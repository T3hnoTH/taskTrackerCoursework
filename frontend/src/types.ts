export type ProjectRole = 'Manager' | 'Executor';

export type TaskPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export interface User {
  id: string;
  userName: string;
  email: string;
  displayName: string | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  ownerName: string;
  memberCount: number;
  isManager: boolean;
}

export interface Member {
  userId: string;
  userName: string;
  displayName: string;
  email: string;
  role: ProjectRole;
}

export interface ProjectDetails {
  id: string;
  name: string;
  description: string | null;
  ownerName: string;
  members: Member[];
}

export interface Task {
  id: string;
  columnId: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  position: number;
  createdAt: string;
  tags: Tag[];
}

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface BoardColumn {
  id: string;
  name: string;
  position: number;
  isDone: boolean;
  tasks: Task[];
}

export interface Board {
  projectId: string;
  columns: BoardColumn[];
}

export interface PriorityStat {
  priority: TaskPriority;
  count: number;
}

export interface TagStat {
  tagId: string;
  name: string;
  color: string;
  count: number;
}

export interface Analytics {
  total: number;
  done: number;
  overdue: number;
  completionPercent: number;
  byPriority: PriorityStat[];
  byTag: TagStat[];
}

export const priorityOrder: TaskPriority[] = ['Low', 'Normal', 'High', 'Urgent'];
