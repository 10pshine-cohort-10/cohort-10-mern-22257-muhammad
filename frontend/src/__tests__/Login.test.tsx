import { fireEvent, screen } from '@testing-library/react';
import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { notesApi } from '../api/notes';
import { renderApp, testAuthResult } from './helpers/renderApp';

function fillAndSubmit(email: string, password: string): void {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('Login page', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    localStorage.clear();
  });

  it('logs in, saves the token and shows the dashboard', () => {
    const login = jest.spyOn(authApi, 'login').mockResolvedValue(testAuthResult);
    jest.spyOn(notesApi, 'list').mockResolvedValue([]);
    renderApp('/login');

    fillAndSubmit('sara@example.com', 'password123');

    return screen.findByRole('heading', { name: 'Your notes' }).then(() => {
      expect(login).toHaveBeenCalledWith({ email: 'sara@example.com', password: 'password123' });
      expect(localStorage.getItem('token')).toBe('test-token');
    });
  });

  it('shows the error from the server and lets the user try again', () => {
    jest.spyOn(authApi, 'login').mockRejectedValue(new ApiError('Invalid email or password', 401));
    renderApp('/login');

    fillAndSubmit('sara@example.com', 'wrong-password');

    return screen.findByRole('alert').then((alert) => {
      expect(alert).toHaveTextContent('Invalid email or password');
      expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
      expect(localStorage.getItem('token')).toBeNull();
    });
  });

  it('shows a general message when the error is not from the API', () => {
    jest.spyOn(authApi, 'login').mockRejectedValue(new Error('boom'));
    renderApp('/login');

    fillAndSubmit('sara@example.com', 'password123');

    return screen.findByRole('alert').then((alert) => {
      expect(alert).toHaveTextContent('Something went wrong, please try again');
    });
  });

  it('disables the button while the request is running', () => {
    // A promise that never settles keeps the form in its submitting state
    jest.spyOn(authApi, 'login').mockReturnValue(new Promise<never>(() => undefined));
    renderApp('/login');

    fillAndSubmit('sara@example.com', 'password123');

    expect(screen.getByRole('button', { name: 'Logging in...' })).toBeDisabled();
  });

  it('links to the signup page', () => {
    renderApp('/login');

    fireEvent.click(screen.getByRole('link', { name: 'Sign up' }));

    expect(screen.getByRole('heading', { name: 'Create an account' })).toBeInTheDocument();
  });
});
