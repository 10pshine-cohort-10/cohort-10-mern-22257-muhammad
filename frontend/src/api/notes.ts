import { Note, NotesResponse } from '../types';
import { apiRequest } from './client';

export const notesApi = {
  list(): Promise<Note[]> {
    return apiRequest<NotesResponse>('/notes').then((data) => data.notes);
  },

  remove(id: string): Promise<void> {
    return apiRequest<void>(`/notes/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
