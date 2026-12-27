import { fireEvent, render, screen } from '@testing-library/react';
import RichTextEditor from '../components/RichTextEditor';

function renderEditor(initialContent: string, onChange: (html: string) => void = jest.fn()): void {
  render(
    <>
      <span id="content-label">Content</span>
      <RichTextEditor initialContent={initialContent} labelId="content-label" onChange={onChange} />
    </>,
  );
}

describe('RichTextEditor', () => {
  it('shows the initial content in a labelled text box', () => {
    renderEditor('<p>Hello <strong>world</strong></p>');

    const textbox = screen.getByRole('textbox', { name: 'Content' });
    expect(textbox).toHaveTextContent('Hello world');
    expect(textbox.querySelector('strong')).toHaveTextContent('world');
  });

  it('keeps every heading level the server allows', () => {
    renderEditor('<h1>One</h1><h2>Two</h2><h3>Three</h3>');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('One');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Two');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Three');
  });

  it('keeps the first number of a numbered list', () => {
    const onChange = jest.fn<void, [string]>();
    renderEditor('<p>Steps</p><ol start="5"><li><p>five</p></li></ol>', onChange);

    fireEvent.click(screen.getByRole('button', { name: 'Quote' }));

    expect(onChange.mock.lastCall?.[0]).toContain('<ol start="5">');
  });

  it('keeps formatting inside code', () => {
    const onChange = jest.fn<void, [string]>();
    renderEditor('<p><code>a <strong>b</strong></code></p><pre><code>c <em>d</em></code></pre><p>end</p>', onChange);

    // Any edit makes the editor report its full HTML
    fireEvent.click(screen.getByRole('button', { name: 'Quote' }));

    const html = document.createElement('div');
    html.innerHTML = onChange.mock.calls[0][0];
    expect(html.querySelector('p code strong, p strong code')).toHaveTextContent('b');
    expect(html.querySelector('pre > code > em')).toHaveTextContent('d');
    expect(html.querySelector('pre code code')).toBeNull();
  });

  it('has a text button for every toolbar action', () => {
    renderEditor('');

    const names = screen.getAllByRole('button').map((button) => button.textContent);
    expect(names).toEqual(['Bold', 'Italic', 'Underline', 'Heading', 'Bullet list', 'Numbered list', 'Quote', 'Undo', 'Redo']);
  });

  // TipTap keeps an empty paragraph after a list or heading, so there is always a line to type below it
  it('turns the current paragraph into a list and reports the new HTML', () => {
    const onChange = jest.fn<void, [string]>();
    renderEditor('<p>Milk</p>', onChange);

    fireEvent.click(screen.getByRole('button', { name: 'Bullet list' }));

    expect(onChange).toHaveBeenLastCalledWith('<ul><li><p>Milk</p></li></ul><p></p>');
    expect(screen.getByRole('button', { name: 'Bullet list' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('makes a heading and can undo it', () => {
    const onChange = jest.fn<void, [string]>();
    renderEditor('<p>Plan</p>', onChange);

    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Heading' }));
    expect(onChange).toHaveBeenLastCalledWith('<h2>Plan</h2><p></p>');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onChange).toHaveBeenLastCalledWith('<p>Plan</p>');
    expect(screen.getByRole('button', { name: 'Redo' })).toBeEnabled();
  });

  it('reports an empty string, not an empty paragraph, when everything is undone', () => {
    const onChange = jest.fn<void, [string]>();
    renderEditor('', onChange);

    fireEvent.click(screen.getByRole('button', { name: 'Quote' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(onChange).toHaveBeenLastCalledWith('');
  });
});
