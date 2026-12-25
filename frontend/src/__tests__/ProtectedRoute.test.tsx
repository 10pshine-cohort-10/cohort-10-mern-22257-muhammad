import { fireEvent, screen } from '@testing-library/react';
import { ApiError } from '../api/client';
import { notesApi } from '../api/notes';
import { renderApp, testUser } from './helpers/renderApp';

type FetchMock = jest.Mock<Promise<Response>, [RequestInfo | URL, RequestInit?]>;

// Only the parts of Response that api/client.ts reads
function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: () => Promise.resolve(body),
  } as Response;
}

describe('ProtectedRoute', () => {
  let fetchMock: FetchMock;

  beforeEach(() => {
    fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();
    global.fetch = fetchMock;
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('sends a visitor without a token to the login page', () => {
    renderApp('/');

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the page once a saved token is confirmed by the server', () => {
    localStorage.setItem('token', 'saved-token');
    fetchMock.mockImplementation((url) =>
      Promise.resolve(url === '/api/auth/me' ? jsonResponse(200, { user: testUser }) : jsonResponse(200, { notes: [] })),
    );
    renderApp('/');

    expect(screen.getByText('Loading...')).toBeInTheDocument();

    return screen.findByRole('heading', { name: 'Your notes' }).then(() => {
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('/api/auth/me');
      expect(init?.headers).toEqual({ Authorization: 'Bearer saved-token' });
    });
  });

  it('clears a rejected token and sends the user to the login page', () => {
    localStorage.setItem('token', 'expired-token');
    fetchMock.mockResolvedValue(jsonResponse(401, { error: { message: 'Invalid or expired token', status: 401 } }));
    renderApp('/');

    return screen.findByRole('heading', { name: 'Log in' }).then(() => {
      expect(localStorage.getItem('token')).toBeNull();
    });
  });

  it('sends nothing once another tab has switched accounts, and leaves that login alone', () => {
    localStorage.setItem('token', 'my-token');
    fetchMock.mockImplementation((url) =>
      Promise.resolve(url === '/api/auth/me' ? jsonResponse(200, { user: testUser }) : jsonResponse(200, { notes: [] })),
    );
    renderApp('/');

    return screen
      .findByText("You don't have any notes yet.")
      .then(() => {
        localStorage.setItem('token', 'other-account');
        fetchMock.mockClear();
        return notesApi.create({ title: 'Private', content: '' }).then(
          () => Promise.reject(new Error('create should have failed')),
          (err: unknown) => expect((err as ApiError).message).toMatch(/another tab/),
        );
      })
      .then(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
        return screen.findByRole('heading', { name: 'Log in' });
      })
      .then(() => {
        expect(fetchMock).not.toHaveBeenCalled();
        expect(localStorage.getItem('token')).toBe('other-account');
      });
  });

  it('keeps the token but shows the login page when the server cannot be reached', () => {
    localStorage.setItem('token', 'saved-token');
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderApp('/');

    return screen.findByRole('heading', { name: 'Log in' }).then(() => {
      expect(localStorage.getItem('token')).toBe('saved-token');
    });
  });
});
