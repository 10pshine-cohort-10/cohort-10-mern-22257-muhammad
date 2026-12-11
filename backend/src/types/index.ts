export interface ErrorResponse {
  error: {
    message: string;
    status: number;
  };
}

export interface HealthResponse {
  status: 'ok';
  database: 'connected' | 'disconnected';
}

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

export interface UserWithPassword extends User {
  passwordHash: string;
}

export interface AuthResult {
  user: User;
  token: string;
}

export interface UserResponse {
  user: User;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface NoteResponse {
  note: Note;
}

export interface NotesResponse {
  notes: Note[];
}

export interface AuthUser {
  id: string;
}

// Lets the auth middleware put the logged-in user on req.user
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
