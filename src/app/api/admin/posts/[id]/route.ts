import { actionRoute, deleteRoute, saveRoute } from '@/lib/admin/doc-routes';

export const PUT = saveRoute('posts');
export const PATCH = actionRoute('posts');
export const DELETE = deleteRoute('posts');
