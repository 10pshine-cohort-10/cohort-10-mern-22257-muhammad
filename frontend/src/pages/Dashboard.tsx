import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { notesApi } from '../api/notes';
import NoteCard from '../components/NoteCard';
import { Note } from '../types';

export default function Dashboard() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    notesApi
      .list()
      .then((loaded) => {
        if (active) {
          setNotes(loaded);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(errorMessage(err));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function handleDelete(note: Note) {
    if (!window.confirm(`Delete "${note.title}"? This can't be undone.`)) {
      return;
    }
    setError(null);
    setDeletingId(note.id);
    notesApi
      .remove(note.id)
      .then(() => {
        setNotes((current) => current?.filter((item) => item.id !== note.id) ?? null);
      })
      .catch((err: unknown) => {
        setError(errorMessage(err));
      })
      .finally(() => {
        setDeletingId(null);
      });
  }

  return (
    <main className="container">
      <div className="page-header">
        <h1>Your notes</h1>
        <Link className="btn btn-primary" to="/notes/new">
          New note
        </Link>
      </div>

      {error && (
        <p className="alert-error" role="alert">
          {error}
        </p>
      )}

      {notes === null && !error && <p className="page-message">Loading...</p>}

      {notes?.length === 0 && (
        <div className="empty-state">
          <p>You don't have any notes yet.</p>
          <Link className="btn btn-primary" to="/notes/new">
            New note
          </Link>
        </div>
      )}

      {notes && notes.length > 0 && (
        <div className="notes-grid">
          {notes.map((note) => (
            <NoteCard key={note.id} note={note} deleting={deletingId === note.id} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </main>
  );
}
