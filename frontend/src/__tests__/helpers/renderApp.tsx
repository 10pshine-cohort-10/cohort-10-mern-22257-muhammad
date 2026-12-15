import { render, RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../../App';
import { AuthProvider } from '../../context/AuthContext';
import { AuthResult, User } from '../../types';

export const testUser: User = {
  id: '665f1c2b8a1e4b0012345678',
  name: 'Sara Ahmed',
  email: 'sara@example.com',
  createdAt: '2026-12-01T10:00:00.000Z',
};

export const testAuthResult: AuthResult = { user: testUser, token: 'test-token' };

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
