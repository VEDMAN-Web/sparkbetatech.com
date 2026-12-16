// A cell that starts with one of these could run as a formula when the file is opened in Excel.
const cell = (v: unknown) => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@\t\r\n]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export const toCsv = (rows: unknown[][]) => '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
export const csvFile = (text: string, name: string) => new Response(text, {
  headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' }
});
