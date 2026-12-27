import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { notesApi } from '../api/notes';
import RichTextEditor from '../components/RichTextEditor';

// Same limit as the server. The browser's maxLength counts UTF-16 units, like Mongoose does.
const TITLE_MAX_LENGTH = 150;

interface NoteFormProps {
  id?: string;
}

// The key gives every note its own form. Without it, going from one note to another with the
// browser's back button keeps the old text, which could then be saved under the wrong note.
export default function NoteEditor() {
  const { id } = useParams();
  return <NoteForm key={id ?? 'new'} id={id} />;
}

function NoteForm({ id }: NoteFormProps) {
  const navigate = useNavigate();
  const mounted = useRef(false);
  const isNew = id === undefined;

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [loaded, setLoaded] = useState(isNew);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (id === undefined) {
      return;
    }
    let active = true;
    notesApi
      .get(id)
      .then((note) => {
        if (active) {
          setTitle(note.title);
          setContent(note.content);
          setUpdatedAt(note.updatedAt);
          setLoaded(true);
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
  }, [id]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setTitleError('Title is required');
      return;
    }
    setTitleError(null);
    setError(null);
    setSaving(true);

    const input = { title: title.trim(), content };
    const request = id === undefined ? notesApi.create(input) : notesApi.update(id, { ...input, updatedAt });
    request
      .then(() => {
        // The user may have left while the save was running, so don't pull them off another page
        if (mounted.current) {
          void navigate('/');
        }
      })
      .catch((err: unknown) => {
        setError(errorMessage(err));
        setSaving(false);
      });
  }

  if (!loaded) {
    return (
      <main className="container">
        {error ? (
          <>
            <p className="alert-error" role="alert">
              {error}
            </p>
            <Link to="/">Back to your notes</Link>
          </>
        ) : (
          <p className="page-message">Loading...</p>
        )}
      </main>
    );
  }

  return (
    <main className="container">
      <form className="form note-form" onSubmit={handleSubmit} noValidate>
        <h1>{isNew ? 'New note' : 'Edit note'}</h1>
        {error && (
          <p className="alert-error" role="alert">
            {error}
          </p>
        )}
        <div className="field">
          <label htmlFor="title">Title</label>
          <input
            id="title"
            className="input"
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            aria-invalid={titleError !== null}
            aria-describedby={titleError ? 'title-error' : undefined}
            // Anything typed while saving would be lost when the page closes
            disabled={saving}
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleError(null);
            }}
          />
          {titleError && (
            <small id="title-error" className="field-error">
              {titleError}
            </small>
          )}
        </div>
        <div className="field">
          <span id="content-label" className="field-label">
            Content
          </span>
          <RichTextEditor
            initialContent={content}
            labelId="content-label"
            disabled={saving}
            onChange={setContent}
          />
        </div>
        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </button>
          <Link className="btn btn-secondary" to="/">
            Cancel
          </Link>
        </div>
      </form>
    </main>
  );
}
