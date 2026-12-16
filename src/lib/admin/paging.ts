export const pageNumber = (v: unknown) => Math.max(1, Math.trunc(Number(v)) || 1);
