import { api } from './client';
import type {
  Analytics,
  AuthResponse,
  Board,
  Member,
  Project,
  ProjectDetails,
  ProjectRole,
  Tag,
  Task,
  TaskPriority,
  User
} from '../types';

export interface TaskInput {
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
  assigneeId: string | null;
}

export const authApi = {
  login: (login: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { login, password }).then((r) => r.data),
  register: (userName: string, email: string, password: string, displayName: string) =>
    api.post<AuthResponse>('/auth/register', { userName, email, password, displayName }).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
  updateProfile: (userName: string, displayName: string) =>
    api.put<User>('/auth/profile', { userName, displayName }).then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword })
};

export const projectsApi = {
  list: () => api.get<Project[]>('/projects').then((r) => r.data),
  get: (id: string) => api.get<ProjectDetails>(`/projects/${id}`).then((r) => r.data),
  create: (name: string, description: string | null, language: string) =>
    api.post<Project>('/projects', { name, description, language }).then((r) => r.data),
  addMember: (id: string, email: string, role: ProjectRole) =>
    api.post<Member>(`/projects/${id}/members`, { email, role }).then((r) => r.data),
  removeMember: (id: string, userId: string) => api.delete(`/projects/${id}/members/${userId}`),
  analytics: (id: string) => api.get<Analytics>(`/projects/${id}/analytics`).then((r) => r.data)
};

export const boardApi = {
  get: (projectId: string) => api.get<Board>(`/projects/${projectId}/board`).then((r) => r.data),
  createColumn: (projectId: string, name: string, isDone: boolean) =>
    api.post(`/projects/${projectId}/board/columns`, { name, isDone }).then((r) => r.data),
  updateColumn: (projectId: string, columnId: string, name: string, isDone: boolean) =>
    api.patch(`/projects/${projectId}/board/columns/${columnId}`, { name, isDone }),
  deleteColumn: (projectId: string, columnId: string) =>
    api.delete(`/projects/${projectId}/board/columns/${columnId}`),
  moveColumn: (projectId: string, columnId: string, targetIndex: number) =>
    api.patch(`/projects/${projectId}/board/columns/${columnId}/move`, { targetIndex })
};

export const tagsApi = {
  list: (projectId: string) => api.get<Tag[]>(`/projects/${projectId}/tags`).then((r) => r.data),
  create: (projectId: string, name: string, color: string) =>
    api.post<Tag>(`/projects/${projectId}/tags`, { name, color }).then((r) => r.data),
  remove: (tagId: string) => api.delete(`/tags/${tagId}`),
  setTaskTags: (taskId: string, tagIds: string[]) =>
    api.put<Tag[]>(`/tasks/${taskId}/tags`, { tagIds }).then((r) => r.data)
};

export const tasksApi = {
  create: (columnId: string, input: TaskInput) =>
    api.post<Task>('/tasks', { columnId, ...input }).then((r) => r.data),
  update: (id: string, input: TaskInput) => api.patch<Task>(`/tasks/${id}`, input).then((r) => r.data),
  remove: (id: string) => api.delete(`/tasks/${id}`),
  move: (id: string, columnId: string, targetIndex: number) =>
    api.patch(`/tasks/${id}/move`, { columnId, targetIndex }).then((r) => r.data)
};
