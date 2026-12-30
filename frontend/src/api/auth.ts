import { AuthResult, LoginInput, SignupInput, User, UserResponse } from '../types';
import { apiRequest } from './client';

export const authApi = {
  signup(input: SignupInput): Promise<AuthResult> {
    return apiRequest<AuthResult>('/auth/signup', { method: 'POST', body: input, withoutToken: true });
  },

  login(input: LoginInput): Promise<AuthResult> {
    return apiRequest<AuthResult>('/auth/login', { method: 'POST', body: input, withoutToken: true });
  },

  logout(): Promise<void> {
    return apiRequest<void>('/auth/logout', { method: 'POST' });
  },

  getCurrentUser(): Promise<User> {
    return apiRequest<UserResponse>('/auth/me').then((data) => data.user);
  },
};
