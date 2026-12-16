import { openRoute } from '@/lib/admin/api';
import { endSession } from '@/lib/admin/auth';

export const POST = openRoute(endSession);
