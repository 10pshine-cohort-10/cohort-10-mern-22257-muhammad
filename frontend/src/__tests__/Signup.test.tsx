import { fireEvent, screen } from '@testing-library/react';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { notesApi } from '../api/notes';
import { renderApp, testAuthResult } from './helpers/renderApp';

function fillAndSubmit(): void {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sara Ahmed' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'sara@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));
}

describe('Signup page', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  it('creates the account and shows the dashboard', () => {
    const signup = jest.spyOn(authApi, 'signup').mockResolvedValue(testAuthResult);
    jest.spyOn(notesApi, 'list').mockResolvedValue([]);
    renderApp('/signup');

    fillAndSubmit();

    return screen.findByRole('heading', { name: 'Your notes' }).then(() => {
      expect(signup).toHaveBeenCalledWith({ name: 'Sara Ahmed', email: 'sara@example.com', password: 'password123' });
      expect(localStorage.getItem('token')).toBe('test-token');
    });
  });

  it('shows the server message when the email is already taken', () => {
    jest.spyOn(authApi, 'signup').mockRejectedValue(new ApiError('Email is already registered', 409));
    renderApp('/signup');

    fillAndSubmit();

    return screen.findByRole('alert').then((alert) => {
      expect(alert).toHaveTextContent('Email is already registered');
      expect(screen.getByRole('button', { name: 'Sign up' })).toBeEnabled();
    });
  });

  it('tells the user the minimum password length', () => {
    renderApp('/signup');

    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('At least 8 characters');
    expect(screen.getByLabelText('Password')).toHaveAttribute('minLength', '8');
  });

  it('links back to the login page', () => {
    renderApp('/signup');

    fireEvent.click(screen.getByRole('link', { name: 'Log in' }));

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });
});
