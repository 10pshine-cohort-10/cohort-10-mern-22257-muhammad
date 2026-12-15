export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthResult {
  user: User;
  token: string;
}

export interface UserResponse {
  user: User;
}

export interface ErrorResponse {
  error: {
    message: string;
    status: number;
  };
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface SignupInput extends LoginInput {
  name: string;
}
