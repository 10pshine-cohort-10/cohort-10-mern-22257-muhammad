import { Link } from 'react-router-dom';
import { Note } from '../types';
import { stripHtml } from '../utils/stripHtml';

interface NoteCardProps {
  note: Note;
  deleting: boolean;
  onDelete: (note: Note) => void;
}

export default function NoteCard({ note, deleting, onDelete }: NoteCardProps) {
  const preview = stripHtml(note.content);
  const updated = new Date(note.updatedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <article className="card note-card">
      <h3>
        {/* The link covers the whole card (see .note-card-link in global.css) */}
        <Link className="note-card-link" to={`/notes/${note.id}`}>
          {note.title}
        </Link>
      </h3>
      <p className={preview ? 'note-card-preview' : 'note-card-preview text-muted'}>{preview || 'No content'}</p>
      <div className="note-card-footer">
        <span className="text-muted">Updated {updated}</span>
        <button className="btn btn-danger" type="button" onClick={() => onDelete(note)} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>
    </article>
  );
}
