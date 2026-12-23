import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NoteCard from '../components/NoteCard';
import { Note } from '../types';
import { makeNote } from './helpers/renderApp';

function renderCard(note: Note, onDelete: (note: Note) => void = jest.fn(), deleting = false): void {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<NoteCard note={note} deleting={deleting} onDelete={onDelete} />} />
        <Route path="/notes/:id" element={<p>Editor page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('NoteCard', () => {
  it('shows the title, a plain text preview and the updated date', () => {
    renderCard(makeNote());

    expect(screen.getByRole('heading', { name: 'Shopping list' })).toBeInTheDocument();
    expect(screen.getByText('Milk and eggs')).toBeInTheDocument();
    expect(screen.getByText(/^Updated .*2026/)).toBeInTheDocument();
  });

  it('says so when the note has no content', () => {
    renderCard(makeNote({ content: '' }));

    expect(screen.getByText('No content')).toBeInTheDocument();
  });

  it('links to the note', () => {
    renderCard(makeNote());

    expect(screen.getByRole('link', { name: 'Shopping list' })).toHaveAttribute('href', '/notes/665f1c2b8a1e4b00aaaa0001');
  });

  it('calls onDelete with the note and stays on the page', () => {
    const note = makeNote();
    const onDelete = jest.fn<void, [Note]>();
    renderCard(note, onDelete);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onDelete).toHaveBeenCalledWith(note);
    expect(screen.queryByText('Editor page')).not.toBeInTheDocument();
  });

  it('disables the button while the note is being deleted', () => {
    renderCard(makeNote(), jest.fn(), true);

    expect(screen.getByRole('button', { name: 'Deleting...' })).toBeDisabled();
  });
});
