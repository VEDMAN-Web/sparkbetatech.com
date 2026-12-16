import 'server-only';
import path from 'node:path';

// CVs are private. They live beside the pictures but are only served to people who are logged in.
export const CV_NAME = /^[a-f0-9]{24}\.(pdf|docx?)$/;
export const cvPath = (file: string) => path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || './uploads', 'cv', path.basename(file));
