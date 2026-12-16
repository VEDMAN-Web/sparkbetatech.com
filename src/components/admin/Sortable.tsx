'use client';
import { useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from './Icon';

export function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

type Parts = { index: number; grip: ReactNode; arrows: ReactNode; dragging: boolean };
type Props = { ids: string[]; names: string[]; onMove: (from: number, to: number) => void; children: (id: string, parts: Parts) => ReactNode };

/** A list that can be put in order by dragging, with the arrow buttons, or with the keyboard. */
export function Sortable({ ids, names, onMove, children }: Props) {
  const id = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const end = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };
  return (
    <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {ids.map((x, index) => <SortableRow key={x} id={x} index={index} last={index === ids.length - 1} name={names[index] || `Row ${index + 1}`} onMove={onMove}>{children}</SortableRow>)}
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ id, index, last, name, onMove, children }: { id: string; index: number; last: boolean; name: string; onMove: Props['onMove']; children: Props['children'] }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: CSSProperties = { transform: CSS.Translate.toString(transform), transition };
  const grip = <button type="button" ref={setActivatorNodeRef} className="icon-btn grip" {...attributes} {...listeners} aria-label={`Drag ${name}`} title="Drag to move"><Icon name="grip" /></button>;
  const arrows = (
    <>
      <button type="button" className="icon-btn" aria-label={`Move ${name} up`} title="Move up" disabled={index === 0} onClick={() => onMove(index, index - 1)}><Icon name="arrowUp" size={18} /></button>
      <button type="button" className="icon-btn" aria-label={`Move ${name} down`} title="Move down" disabled={last} onClick={() => onMove(index, index + 1)}><Icon name="arrowDown" size={18} /></button>
    </>
  );
  return <div ref={setNodeRef} style={style} className={isDragging ? 'item drag' : 'item-slot'}>{children(id, { index, grip, arrows, dragging: isDragging })}</div>;
}

let counter = 0;
const newKey = () => `k${counter++}`;

/** Steady keys for rows that have no id of their own, so typing and moving never mix rows up. */
export function useRowKeys(length: number) {
  const keys = useRef<string[]>([]);
  while (keys.current.length < length) keys.current.push(newKey());
  if (keys.current.length > length) keys.current.length = length;
  return {
    keys: keys.current,
    move: (from: number, to: number) => { keys.current = moved(keys.current, from, to); },
    remove: (index: number) => { keys.current = keys.current.filter((_, i) => i !== index); }
  };
}
