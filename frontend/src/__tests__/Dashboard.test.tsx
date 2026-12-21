import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ApiError } from '../api/client';
import { notesApi } from '../api/notes';
import { makeNote, renderLoggedIn } from './helpers/renderApp';

const shopping = makeNote();
const ideas = makeNote({ id: '665f1c2b8a1e4b00aaaa0002', title: 'Ideas', content: '<p>Write more tests</p>' });

describe('Dashboard', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  it('lists the user notes', () => {
    jest.spyOn(notesApi, 'list').mockResolvedValue([shopping, ideas]);
    renderLoggedIn('/');

    return screen.findByRole('heading', { name: 'Shopping list' }).then(() => {
      expect(screen.getByRole('heading', { name: 'Ideas' })).toBeInTheDocument();
      expect(screen.getByText('Write more tests')).toBeInTheDocument();
    });
  });

  it('shows an empty state with a New note button when there are no notes', () => {
    jest.spyOn(notesApi, 'list').mockResolvedValue([]);
    renderLoggedIn('/');

    return screen.findByText("You don't have any notes yet.").then(() => {
      expect(screen.getAllByRole('link', { name: 'New note' })).toHaveLength(2);
    });
  });

  it('shows the error when the notes cannot be loaded', () => {
    jest.spyOn(notesApi, 'list').mockRejectedValue(new ApiError('Could not reach the server, please check your connection', 0));
    renderLoggedIn('/');

    return screen.findByRole('alert').then((alert) => {
      expect(alert).toHaveTextContent('Could not reach the server');
      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    });
  });

  it('deletes a note after the user confirms', () => {
    jest.spyOn(notesApi, 'list').mockResolvedValue([shopping, ideas]);
    const remove = jest.spyOn(notesApi, 'remove').mockResolvedValue(undefined);
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
    renderLoggedIn('/');

    return screen.findByRole('heading', { name: 'Shopping list' }).then(() => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);

      expect(confirm).toHaveBeenCalledWith('Delete "Shopping list"? This can\'t be undone.');
      expect(remove).toHaveBeenCalledWith(shopping.id);
      return waitFor(() => {
        expect(screen.queryByRole('heading', { name: 'Shopping list' })).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Ideas' })).toBeInTheDocument();
      });
    });
  });

  it('keeps a pending delete disabled while another one finishes', () => {
    jest.spyOn(notesApi, 'list').mockResolvedValue([shopping, ideas]);
    // The first delete never settles, the second one succeeds
    jest
      .spyOn(notesApi, 'remove')
      .mockImplementation((id) => (id === shopping.id ? new Promise<never>(() => undefined) : Promise.resolve()));
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    renderLoggedIn('/');

    return screen.findByRole('heading', { name: 'Shopping list' }).then(() => {
      const [deleteShopping, deleteIdeas] = screen.getAllByRole('button', { name: 'Delete' });
      fireEvent.click(deleteShopping);
      fireEvent.click(deleteIdeas);
      expect(deleteShopping).toBeDisabled();

      return waitFor(() => {
        expect(screen.queryByRole('heading', { name: 'Ideas' })).not.toBeInTheDocument();
      }).then(() => {
        expect(screen.getByRole('button', { name: 'Deleting...' })).toBeDisabled();
      });
    });
  });

  it('keeps the note when the user cancels', () => {
    jest.spyOn(notesApi, 'list').mockResolvedValue([shopping]);
    const remove = jest.spyOn(notesApi, 'remove');
    jest.spyOn(window, 'confirm').mockReturnValue(false);
    renderLoggedIn('/');

    return screen.findByRole('heading', { name: 'Shopping list' }).then(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      expect(remove).not.toHaveBeenCalled();
      expect(screen.getByRole('heading', { name: 'Shopping list' })).toBeInTheDocument();
    });
  });

  it('keeps the note and shows the error when deleting fails', () => {
    jest.spyOn(notesApi, 'list').mockResolvedValue([shopping]);
    jest.spyOn(notesApi, 'remove').mockRejectedValue(new ApiError('Note not found', 404));
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    renderLoggedIn('/');

    return screen.findByRole('heading', { name: 'Shopping list' }).then(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

      return screen.findByRole('alert').then((alert) => {
        expect(alert).toHaveTextContent('Note not found');
        expect(screen.getByRole('heading', { name: 'Shopping list' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
      });
    });
  });
});
