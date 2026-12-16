'use client';
import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { AddressInput } from './AddressInput';
import { Icon } from './Icon';
import { Field, TextInput } from './Inputs';
import { MediaPicker, mediaUrl } from './MediaPicker';

const Picture = Image.extend({
  addAttributes() { return { src: { default: null }, alt: { default: '' }, width: { default: null }, height: { default: null } }; }
});

/** The text editor. It can make only what the website can show. */
export function RichText({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const [panel, setPanel] = useState<'link' | 'image' | null>(null);
  const [href, setHref] = useState('');
  const last = useRef(value);
  const save = useRef(onChange);
  save.current = onChange;

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, strike: false, underline: false, link: { openOnClick: false, HTMLAttributes: { target: null, rel: null } } }),
      Picture
    ],
    content: value,
    editorProps: { attributes: { 'aria-label': 'Text', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: e }) => { last.current = e.isEmpty ? '' : e.getHTML(); save.current(last.current); }
  });
  // Another version was loaded from outside, for example from the history.
  useEffect(() => {
    if (editor && value !== last.current) { last.current = value; editor.commands.setContent(value, { emitUpdate: false }); }
  }, [editor, value]);

  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => e && {
      h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }), bold: e.isActive('bold'), italic: e.isActive('italic'), link: e.isActive('link'),
      bullets: e.isActive('bulletList'), numbers: e.isActive('orderedList'), quote: e.isActive('blockquote'), undo: e.can().undo(), redo: e.can().redo(),
      image: e.isActive('image') ? { alt: String(e.getAttributes('image').alt ?? '') } : null
    }
  });
  if (!editor || !on) return <div className="rich" style={{ minHeight: 280 }} />;

  const run = () => editor.chain().focus();
  const openLink = () => { setHref(editor.getAttributes('link').href ?? ''); setPanel(panel === 'link' ? null : 'link'); };
  const setLink = () => { if (href) run().extendMarkRange('link').setLink({ href }).run(); else run().extendMarkRange('link').unsetLink().run(); setPanel(null); };
  const tool = (label: string, content: React.ReactNode, act: () => void, pressed?: boolean, disabled?: boolean) => (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={act}>{content}</button>
  );
  return (
    <div className="rich">
      <div className="rich-bar" role="toolbar" aria-label="Text tools">
        {tool('Heading', 'Heading', () => run().toggleHeading({ level: 2 }).run(), on.h2)}
        {tool('Small heading', 'Small heading', () => run().toggleHeading({ level: 3 }).run(), on.h3)}
        {tool('Bold', <b>B</b>, () => run().toggleBold().run(), on.bold)}
        {tool('Italic', <i>I</i>, () => run().toggleItalic().run(), on.italic)}
        {tool('Link', <Icon name="link" size={18} />, openLink, on.link)}
        {tool('List with dots', <Icon name="bullets" size={18} />, () => run().toggleBulletList().run(), on.bullets)}
        {tool('List with numbers', <Icon name="numbers" size={18} />, () => run().toggleOrderedList().run(), on.numbers)}
        {tool('Quote', <Icon name="quote" size={18} />, () => run().toggleBlockquote().run(), on.quote)}
        {tool('Picture', <Icon name="image" size={18} />, () => setPanel('image'))}
        {tool('Line between parts', <Icon name="divider" size={18} />, () => run().setHorizontalRule().run())}
        {tool('Undo', <Icon name="undo" size={18} />, () => run().undo().run(), undefined, !on.undo)}
        {tool('Redo', <Icon name="redo" size={18} />, () => run().redo().run(), undefined, !on.redo)}
      </div>
      {panel === 'link' && (
        <div className="rich-extra">
          <div className="grow"><Field label="Where the link goes" help="First select the words in your text, then choose the page. Choose No link to remove a link.">{(id) => <AddressInput id={id} value={href} onChange={setHref} />}</Field></div>
          <button type="button" className="btn main" onClick={setLink}>Set link</button>
        </div>
      )}
      {on.image && (
        <div className="rich-extra"><div className="grow"><TextInput label="What this picture shows" help="Read aloud to blind visitors and used by Google." value={on.image.alt} onChange={(alt) => editor.commands.updateAttributes('image', { alt })} /></div></div>
      )}
      <EditorContent editor={editor} />
      {panel === 'image' && <MediaPicker onClose={() => setPanel(null)} onPick={(m) => { run().insertContent({ type: 'image', attrs: { src: mediaUrl(m), alt: m.alt, width: m.width, height: m.height } }).run(); setPanel(null); }} />}
    </div>
  );
}
