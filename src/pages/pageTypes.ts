import type { AppDatabase, PageId, User } from '../types';
export type Commit = (updater: (current: AppDatabase) => AppDatabase) => boolean;
export type Notify = (message: string, tone?: 'success' | 'error' | 'info') => void;
export interface ModuleProps { db: AppDatabase; user: User; commit: Commit; notify: Notify; navigate: (page: PageId) => void }
