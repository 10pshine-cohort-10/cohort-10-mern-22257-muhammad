import { fireEvent, screen, within } from '@testing-library/react';
import { authApi } from '../api/auth';
import { notesApi } from '../api/notes';
import { renderLoggedIn } from './helpers/renderApp';

describe('Profile', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  it('shows the user name, email and join date', () => {
    renderLoggedIn('/profile');

    return screen.findByRole('heading', { name: 'Profile' }).then(() => {
      expect(screen.getByText('Sara Ahmed')).toBeInTheDocument();
      expect(screen.getByText('sara@example.com')).toBeInTheDocument();
      expect(screen.getByText(/2026/)).toBeInTheDocument();
    });
  });

  it('logs out and goes to the login page', () => {
    const logout = jest.spyOn(authApi, 'logout').mockResolvedValue(undefined);
    renderLoggedIn('/profile');

    return screen.findByRole('heading', { name: 'Profile' }).then(() => {
      fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Log out' }));

      return screen.findByRole('heading', { name: 'Log in' }).then(() => {
        expect(logout).toHaveBeenCalled();
        expect(localStorage.getItem('token')).toBeNull();
      });
    });
  });

  it('is reachable from the navbar', () => {
    jest.spyOn(notesApi, 'list').mockResolvedValue([]);
    renderLoggedIn('/');

    return screen.findByRole('heading', { name: 'Your notes' }).then(() => {
      fireEvent.click(screen.getByRole('link', { name: 'Profile' }));

      expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
    });
  });
});
