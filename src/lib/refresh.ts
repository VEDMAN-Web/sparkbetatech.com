import 'server-only';
import { revalidatePath } from 'next/cache';

/** Call after any saved change that visitors can see. The public pages are stored
 *  as ready HTML and this makes the server build them again on the next visit. */
export function refreshSite() {
  revalidatePath('/', 'layout');
}
