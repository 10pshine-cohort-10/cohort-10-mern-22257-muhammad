import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import App from '../App';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { notesApi } from '../api/notes';
import { AuthProvider } from '../context/AuthContext';
// App loads this page lazily. Importing it here keeps the first test from timing out on that.
import '../pages/NoteEditor';
import { makeNote, renderLoggedIn, testUser } from './helpers/renderApp';

const note = makeNote();

function setTitle(value: string): void {
  fireEvent.change(screen.getByLabelText('Title'), { target: { value } });
}

describe('NoteEditor', () => {
  beforeEach(() => {
    // Saving and cancelling go back to the dashboard, which loads the list
    jest.spyOn(notesApi, 'list').mockResolvedValue([]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  describe('new note', () => {
    it('creates the note with a trimmed title and goes back to the dashboard', () => {
      const create = jest.spyOn(notesApi, 'create').mockResolvedValue(note);
      renderLoggedIn('/notes/new');

      return screen.findByRole('heading', { name: 'New note' }).then(() => {
        setTitle('  Shopping list  ');
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(create).toHaveBeenCalledWith({ title: 'Shopping list', content: '' });
        return screen.findByRole('heading', { name: 'Your notes' });
      });
    });

    it('asks for a title instead of saving an untitled note', () => {
      const create = jest.spyOn(notesApi, 'create');
      renderLoggedIn('/notes/new');

      return screen.findByRole('heading', { name: 'New note' }).then(() => {
        setTitle('   ');
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(create).not.toHaveBeenCalled();
        expect(screen.getByText('Title is required')).toBeInTheDocument();
        expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');

        setTitle('Ideas');
        expect(screen.queryByText('Title is required')).not.toBeInTheDocument();
        expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'false');
      });
    });

    it('limits the title to 150 characters', () => {
      renderLoggedIn('/notes/new');

      return screen.findByRole('heading', { name: 'New note' }).then(() => {
        expect(screen.getByLabelText('Title')).toHaveAttribute('maxLength', '150');
      });
    });

    it('shows the server error and lets the user try again', () => {
      jest.spyOn(notesApi, 'create').mockRejectedValue(new ApiError('Content is too long', 400));
      renderLoggedIn('/notes/new');

      return screen.findByRole('heading', { name: 'New note' }).then(() => {
        setTitle('Ideas');
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        return screen.findByRole('alert').then((alert) => {
          expect(alert).toHaveTextContent('Content is too long');
          expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
        });
      });
    });

    it('goes back to the dashboard on Cancel without saving', () => {
      const create = jest.spyOn(notesApi, 'create');
      renderLoggedIn('/notes/new');

      return screen.findByRole('heading', { name: 'New note' }).then(() => {
        fireEvent.click(screen.getByRole('link', { name: 'Cancel' }));

        expect(create).not.toHaveBeenCalled();
        return screen.findByRole('heading', { name: 'Your notes' });
      });
    });
  });

  describe('moving between notes', () => {
    // Stands in for the browser's back and forward buttons
    function GoTo({ path }: { path: string }) {
      const navigate = useNavigate();
      return <button onClick={() => navigate(path)}>Go to {path}</button>;
    }

    function renderWithLinks(start: string, paths: string[]): void {
      localStorage.setItem('token', 'saved-token');
      jest.spyOn(authApi, 'getCurrentUser').mockResolvedValue(testUser);
      render(
        <MemoryRouter initialEntries={[start]}>
          <AuthProvider>
            <App />
            {paths.map((path) => (
              <GoTo key={path} path={path} />
            ))}
          </AuthProvider>
        </MemoryRouter>,
      );
    }

    it('shows the other note, and a blank form for a new one', () => {
      const other = makeNote({ id: '665f1c2b8a1e4b00aaaa0002', title: 'Ideas', content: '<p>Write tests</p>' });
      jest.spyOn(notesApi, 'get').mockImplementation((id) => Promise.resolve(id === note.id ? note : other));
      renderWithLinks(`/notes/${note.id}`, [`/notes/${other.id}`, '/notes/new']);

      return screen
        .findByDisplayValue('Shopping list')
        .then(() => {
          fireEvent.click(screen.getByRole('button', { name: `Go to /notes/${other.id}` }));
          return screen.findByDisplayValue('Ideas');
        })
        .then(() => {
          expect(screen.getByRole('textbox', { name: 'Content' })).toHaveTextContent('Write tests');
          fireEvent.click(screen.getByRole('button', { name: 'Go to /notes/new' }));
          return screen.findByRole('heading', { name: 'New note' });
        })
        .then(() => {
          expect(screen.getByLabelText('Title')).toHaveValue('');
          expect(screen.getByRole('textbox', { name: 'Content' })).toHaveTextContent('');
        });
    });

    it('does not leave the current page when an abandoned save finishes', () => {
      let finishSave: () => void = () => undefined;
      jest.spyOn(notesApi, 'get').mockResolvedValue(note);
      jest.spyOn(notesApi, 'update').mockReturnValue(
        new Promise((resolve) => {
          finishSave = () => resolve(note);
        }),
      );
      renderWithLinks(`/notes/${note.id}`, ['/notes/new']);

      return screen
        .findByDisplayValue('Shopping list')
        .then(() => {
          fireEvent.click(screen.getByRole('button', { name: 'Save' }));
          fireEvent.click(screen.getByRole('button', { name: 'Go to /notes/new' }));
          setTitle('Unsaved draft');
          return act(() => {
            finishSave();
            return Promise.resolve();
          });
        })
        .then(() => {
          expect(screen.getByLabelText('Title')).toHaveValue('Unsaved draft');
        });
    });
  });

  describe('existing note', () => {
    it('loads the note into the form', () => {
      const get = jest.spyOn(notesApi, 'get').mockResolvedValue(note);
      renderLoggedIn(`/notes/${note.id}`);

      return screen.findByRole('heading', { name: 'Edit note' }).then(() => {
        expect(get).toHaveBeenCalledWith(note.id);
        expect(screen.getByLabelText('Title')).toHaveValue('Shopping list');
        expect(screen.getByRole('textbox', { name: 'Content' })).toHaveTextContent('Milk and eggs');
      });
    });

    it('saves changes to the same note', () => {
      jest.spyOn(notesApi, 'get').mockResolvedValue(note);
      const update = jest.spyOn(notesApi, 'update').mockResolvedValue(note);
      renderLoggedIn(`/notes/${note.id}`);

      return screen.findByRole('heading', { name: 'Edit note' }).then(() => {
        setTitle('Groceries');
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(update).toHaveBeenCalledWith(note.id, {
          title: 'Groceries',
          content: note.content,
          updatedAt: note.updatedAt,
        });
        return screen.findByRole('heading', { name: 'Your notes' });
      });
    });

    it('locks the form while saving and keeps the text when the save fails', () => {
      let failSave: () => void = () => undefined;
      jest.spyOn(notesApi, 'get').mockResolvedValue(note);
      jest.spyOn(notesApi, 'update').mockReturnValue(
        new Promise((_resolve, reject) => {
          failSave = () => reject(new ApiError('This note was changed somewhere else after you opened it', 409));
        }),
      );
      renderLoggedIn(`/notes/${note.id}`);

      return screen
        .findByRole('heading', { name: 'Edit note' })
        .then(() => {
          setTitle('Groceries');
          fireEvent.click(screen.getByRole('button', { name: 'Save' }));

          expect(screen.getByLabelText('Title')).toBeDisabled();
          expect(screen.getByRole('button', { name: 'Bold' })).toBeDisabled();
          expect(screen.getByRole('textbox', { name: 'Content' })).toHaveAttribute('contenteditable', 'false');
          failSave();
          return screen.findByRole('alert');
        })
        .then((alert) => {
          expect(alert).toHaveTextContent('This note was changed somewhere else');
          expect(screen.getByLabelText('Title')).toBeEnabled();
          expect(screen.getByLabelText('Title')).toHaveValue('Groceries');
          expect(screen.getByRole('textbox', { name: 'Content' })).toHaveAttribute('contenteditable', 'true');
        });
    });

    it('shows the error and a way back when the note cannot be loaded', () => {
      jest.spyOn(notesApi, 'get').mockRejectedValue(new ApiError('Note not found', 404));
      renderLoggedIn('/notes/665f1c2b8a1e4b00aaaa9999');

      return screen.findByRole('alert').then((alert) => {
        expect(alert).toHaveTextContent('Note not found');
        expect(screen.getByRole('link', { name: 'Back to your notes' })).toHaveAttribute('href', '/');
        expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
      });
    });
  });
});
