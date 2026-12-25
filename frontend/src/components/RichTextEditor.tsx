import { useEffect } from 'react';
import { EditorContent, Mark, Node, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

// TipTap drops all other formatting inside code. The server keeps it, so opening and saving a
// note with bold text in a code block would lose the bold.
const NoteKit = StarterKit.extend({
  addExtensions() {
    return (this.parent?.() ?? []).map((extension) => {
      if (extension instanceof Mark && extension.name === 'code') {
        return extension.extend({ excludes: '' });
      }
      if (extension instanceof Node && extension.name === 'codeBlock') {
        return extension.extend({ marks: 'bold italic underline strike' });
      }
      return extension;
    });
  },
});

interface RichTextEditorProps {
  // Read once when the editor is created. The editor keeps its own state after that.
  initialContent: string;
  labelId: string;
  disabled?: boolean;
  onChange: (html: string) => void;
}

interface ToolbarButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function ToolbarButton({ label, active = false, disabled = false, onClick }: ToolbarButtonProps) {
  return (
    <button
      type="button"
      className={active ? 'toolbar-button is-active' : 'toolbar-button'}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

export default function RichTextEditor({ initialContent, labelId, disabled = false, onChange }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      NoteKit.configure({
        // The toolbar only makes h2, but the server also keeps h1 and h3. They have to be
        // listed here, or opening and saving such a note would drop its headings.
        heading: { levels: [1, 2, 3] },
        link: false,
      }),
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: 'editor-content',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
      },
    },
    onUpdate: ({ editor: current }) => {
      // An empty editor still holds "<p></p>", so send an empty string instead
      onChange(current.isEmpty ? '' : current.getHTML());
    },
  });

  // useEditor only reads its editable option once. The false means "don't report this as an edit"
  useEffect(() => {
    editor.setEditable(!disabled, false);
  }, [editor, disabled]);

  // Re-render the toolbar when the selection or formatting changes
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      underline: current.isActive('underline'),
      heading: current.isActive('heading', { level: 2 }),
      bulletList: current.isActive('bulletList'),
      orderedList: current.isActive('orderedList'),
      blockquote: current.isActive('blockquote'),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  });

  return (
    <div className="editor">
      <fieldset className="editor-toolbar" role="toolbar" aria-label="Formatting" disabled={disabled}>
        <ToolbarButton label="Bold" active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()} />
        <ToolbarButton label="Italic" active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()} />
        <ToolbarButton
          label="Underline"
          active={state.underline}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        />
        <ToolbarButton
          label="Heading"
          active={state.heading}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        />
        <ToolbarButton
          label="Bullet list"
          active={state.bulletList}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        />
        <ToolbarButton
          label="Numbered list"
          active={state.orderedList}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        />
        <ToolbarButton
          label="Quote"
          active={state.blockquote}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        />
        <ToolbarButton label="Undo" disabled={!state.canUndo} onClick={() => editor.chain().focus().undo().run()} />
        <ToolbarButton label="Redo" disabled={!state.canRedo} onClick={() => editor.chain().focus().redo().run()} />
      </fieldset>
      <EditorContent editor={editor} />
    </div>
  );
}
