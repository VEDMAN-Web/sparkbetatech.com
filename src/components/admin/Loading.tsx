/** Soft grey shapes that show where the numbers will be, while they are on their way. */
export function Loading({ text, tall = false }: { text: string; tall?: boolean }) {
  return (
    <div role="status" className={tall ? 'stack' : 'pad'}>
      <span className="sr">{text}</span>
      {(tall ? [120, 150, 320] : [96]).map((height) => <div key={height} className="ghost" style={{ height }} />)}
    </div>
  );
}
