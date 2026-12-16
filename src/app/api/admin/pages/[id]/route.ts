import { actionRoute, deleteRoute, saveRoute } from '@/lib/admin/doc-routes';

export const PUT = saveRoute('pages');
export const PATCH = actionRoute('pages');
export const DELETE = deleteRoute('pages');
