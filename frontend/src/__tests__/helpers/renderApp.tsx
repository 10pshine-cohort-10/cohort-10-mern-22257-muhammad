import { render, RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../../App';
import { authApi } from '../../api/auth';
import { AuthProvider } from '../../context/AuthContext';
import { AuthResult, Note, User } from '../../types';

export const testUser: User = {
  id: '665f1c2b8a1e4b0012345678',
  name: 'Sara Ahmed',
  email: 'sara@example.com',
  createdAt: '2026-12-01T10:00:00.000Z',
};

export const testAuthResult: AuthResult = { user: testUser, token: 'test-token' };

export function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: '665f1c2b8a1e4b00aaaa0001',
    title: 'Shopping list',
    content: '<p>Milk and <strong>eggs</strong></p>',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
    ...overrides,
  };
}

// Renders the whole app at the given path, so redirects between pages run for real
export function renderApp(path: string): RenderResult {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

// Same, with a saved token that /auth/me accepts. Wait for the page content before
// asserting, because the user loads first.
export function renderLoggedIn(path: string): RenderResult {
  localStorage.setItem('token', 'saved-token');
  jest.spyOn(authApi, 'getCurrentUser').mockResolvedValue(testUser);
  return renderApp(path);
}
