import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Link2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Highlighter,
  RemoveFormatting,
  Check,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BENGALI_FONT_PRESETS } from '../../lib/fontLoader';
import {
  parseEditorElementToRichNodes,
  resolveBlockFontFamily,
  richNodesToEditorHtml,
  sanitizeSafeLink,
} from '../../lib/pageBlocks';
import type { RichParagraphNode, TextAlignMode, TypographyStyle } from '../../types';

const TEXT_COLORS = ['#12366A', '#334863', '#2563EB', '#15803D', '#EA580C', '#7C3AED', '#DC2626', '#64748B'];
const HIGHLIGHT_COLORS = ['transparent', '#FEF08A', '#DBEAFE', '#DCFCE7', '#FFEDD5', '#EDE9FE', '#FCE7F3'];

export function RichTextEditor({
  value,
  onChange,
  typography,
  onTypographyChange,
  showTypographyControls = true,
  placeholder,
}: {
  value: RichParagraphNode[];
  onChange: (next: RichParagraphNode[]) => void;
  typography: TypographyStyle;
  onTypographyChange: (patch: Partial<TypographyStyle>) => void;
  showTypographyControls?: boolean;
  placeholder?: string;
}) {
  const { lang, uploadedFonts } = useApp();
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastHtmlRef = useRef<string>('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const savedRangeRef = useRef<Range | null>(null);

  // Sync external value changes (e.g., switching BN/EN tab) cleanly
  useEffect(() => {
    if (!editorRef.current) return;
    const html = richNodesToEditorHtml(value);
    if (html !== lastHtmlRef.current && document.activeElement !== editorRef.current) {
      editorRef.current.innerHTML = html;
      lastHtmlRef.current = html;
    }
  }, [value]);

  const emitChange = () => {
    if (!editorRef.current) return;
    lastHtmlRef.current = editorRef.current.innerHTML;
    onChange(parseEditorElementToRichNodes(editorRef.current));
  };

  const exec = (command: string, val?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, val);
    emitChange();
  };

  const openLinkPopover = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
    setLinkUrl('');
    setShowLinkInput((prev) => !prev);
  };

  const applyLink = () => {
    const safe = sanitizeSafeLink(linkUrl);
    if (!safe) {
      setShowLinkInput(false);
      return;
    }
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    document.execCommand('createLink', false, safe);
    emitChange();
    setShowLinkInput(false);
    setLinkUrl('');
  };

  const previewFontFamily = resolveBlockFontFamily(typography.fontKey);

  return (
    <div className="space-y-3">
      {/* Pixel-perfect typography bar */}
      {showTypographyControls && (
        <div className="p-3 rounded-xl bg-[#F0F7FD] border border-[#DCE7F2] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="col-span-2">
            <label className="block text-[11px] font-medium text-[#5F738D] mb-1">
              {lang === 'bn' ? 'ফন্ট ফ্যামিলি' : 'Font Family'}
            </label>
            <select
              value={typography.fontKey}
              onChange={(e) => onTypographyChange({ fontKey: e.target.value })}
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
            >
              <option value="">{lang === 'bn' ? 'ডিফল্ট ওয়েবসাইট ফন্ট' : 'Site Default Font'}</option>
              <optgroup label={lang === 'bn' ? 'বিল্ট-ইন বাংলা ফন্ট' : 'Bengali Presets'}>
                {BENGALI_FONT_PRESETS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
              {uploadedFonts.length > 0 && (
                <optgroup label={lang === 'bn' ? 'আপলোড করা কাস্টম ফন্ট' : 'Uploaded Custom Fonts'}>
                  {uploadedFonts.map((f) => (
                    <option key={f.id} value={`custom:${f.id}`}>
                      {f.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#5F738D] mb-1">
              {lang === 'bn' ? 'সাইজ (px)' : 'Size (px)'}
            </label>
            <input
              type="number"
              min={12}
              max={64}
              value={typography.fontSizePx}
              onChange={(e) =>
                onTypographyChange({
                  fontSizePx: Math.max(12, Math.min(64, Number(e.target.value) || 16)),
                })
              }
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#5F738D] mb-1">
              {lang === 'bn' ? 'ওয়েট' : 'Weight'}
            </label>
            <select
              value={typography.fontWeight}
              onChange={(e) => onTypographyChange({ fontWeight: Number(e.target.value) || 400 })}
              className="w-full min-h-[36px] px-2 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
            >
              <option value={400}>400 Regular</option>
              <option value={500}>500 Medium</option>
              <option value={600}>600 SemiBold</option>
              <option value={700}>700 Bold</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#5F738D] mb-1">
              {lang === 'bn' ? 'লাইন হাইট' : 'Line Height'}
            </label>
            <input
              type="number"
              step={0.05}
              min={1.1}
              max={2.4}
              value={typography.lineHeight}
              onChange={(e) =>
                onTypographyChange({
                  lineHeight: Math.max(1.1, Math.min(2.4, Number(e.target.value) || 1.8)),
                })
              }
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#5F738D] mb-1">
              {lang === 'bn' ? 'লেটার গ্যাপ (em)' : 'Tracking (em)'}
            </label>
            <input
              type="number"
              step={0.01}
              min={-0.04}
              max={0.15}
              value={typography.letterSpacingEm}
              onChange={(e) =>
                onTypographyChange({
                  letterSpacingEm: Math.max(-0.04, Math.min(0.15, Number(e.target.value) || 0)),
                })
              }
              className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A] tabular-nums"
            />
          </div>
        </div>
      )}

      {/* Formatting Toolbar */}
      <div className="rounded-xl border border-[#DCE7F2] bg-white overflow-hidden">
        <div className="px-2 py-2 border-b border-[#EEF5FB] bg-[#F8FBFE] flex flex-wrap items-center gap-1">
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); exec('formatBlock', '<h2>'); }}
            title="Heading 2"
            className="px-2 h-8 rounded-md text-xs font-bold text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer"
          >
            H2
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); exec('formatBlock', '<h3>'); }}
            title="Heading 3"
            className="px-2 h-8 rounded-md text-xs font-semibold text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer"
          >
            H3
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); exec('formatBlock', '<p>'); }}
            title="Paragraph"
            className="px-2 h-8 rounded-md text-xs font-medium text-[#334863] hover:bg-[#E6F1FC] cursor-pointer"
          >
            P
          </button>

          <span className="w-px h-5 bg-[#DCE7F2] mx-1" />

          <button type="button" onMouseDown={(e) => { e.preventDefault(); exec('bold'); }} title="Bold" className="w-8 h-8 rounded-md flex items-center justify-center text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer">
            <Bold className="w-4 h-4" />
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); exec('italic'); }} title="Italic" className="w-8 h-8 rounded-md flex items-center justify-center text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer">
            <Italic className="w-4 h-4" />
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); exec('underline'); }} title="Underline" className="w-8 h-8 rounded-md flex items-center justify-center text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer">
            <Underline className="w-4 h-4" />
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); exec('strikeThrough'); }} title="Strikethrough" className="w-8 h-8 rounded-md flex items-center justify-center text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer">
            <Strikethrough className="w-4 h-4" />
          </button>

          <span className="w-px h-5 bg-[#DCE7F2] mx-1" />

          <button type="button" onMouseDown={(e) => { e.preventDefault(); exec('insertUnorderedList'); }} title="Bullet list" className="w-8 h-8 rounded-md flex items-center justify-center text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer">
            <List className="w-4 h-4" />
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); exec('insertOrderedList'); }} title="Numbered list" className="w-8 h-8 rounded-md flex items-center justify-center text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer">
            <ListOrdered className="w-4 h-4" />
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); exec('formatBlock', '<blockquote>'); }} title="Quote" className="w-8 h-8 rounded-md flex items-center justify-center text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer">
            <Quote className="w-4 h-4" />
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); openLinkPopover(); }} title="Insert link" className="w-8 h-8 rounded-md flex items-center justify-center text-[#12366A] hover:bg-[#E6F1FC] cursor-pointer">
            <Link2 className="w-4 h-4" />
          </button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); exec('removeFormat'); }} title="Clear formatting" className="w-8 h-8 rounded-md flex items-center justify-center text-[#5F738D] hover:bg-[#E6F1FC] cursor-pointer">
            <RemoveFormatting className="w-4 h-4" />
          </button>

          <span className="w-px h-5 bg-[#DCE7F2] mx-1" />

          {(
            [
              { align: 'left', Icon: AlignLeft },
              { align: 'center', Icon: AlignCenter },
              { align: 'right', Icon: AlignRight },
              { align: 'justify', Icon: AlignJustify },
            ] as Array<{ align: TextAlignMode; Icon: React.ComponentType<{ className?: string }> }>
          ).map(({ align, Icon }) => (
            <button
              key={align}
              type="button"
              onClick={() => onTypographyChange({ textAlign: align })}
              title={`Align ${align}`}
              className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
                typography.textAlign === align
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#5F738D] hover:bg-[#E6F1FC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        {/* Color & Highlight quick row */}
        <div className="px-2.5 py-1.5 border-b border-[#EEF5FB] flex flex-wrap items-center gap-3 text-[11px] text-[#5F738D]">
          <div className="flex items-center gap-1">
            <span>{lang === 'bn' ? 'রঙ:' : 'Color:'}</span>
            {TEXT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); exec('foreColor', hex); }}
                title={hex}
                className="w-4 h-4 rounded-full border border-black/15 cursor-pointer"
                style={{ backgroundColor: hex }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom text color"
              value={typography.textColor || '#334863'}
              onChange={(e) => onTypographyChange({ textColor: e.target.value })}
              className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
            />
          </div>

          <div className="flex items-center gap-1">
            <Highlighter className="w-3.5 h-3.5" />
            {HIGHLIGHT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); exec('hiliteColor', hex); }}
                title={hex === 'transparent' ? 'None' : hex}
                className="w-4 h-4 rounded border border-[#CBD5E1] cursor-pointer"
                style={{ backgroundColor: hex === 'transparent' ? '#FFFFFF' : hex }}
              />
            ))}
          </div>
        </div>

        {/* Inline link input popover (zero window.prompt) */}
        {showLinkInput && (
          <div className="px-3 py-2 bg-[#EFF6FF] border-b border-[#BFDBFE] flex items-center gap-2">
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://... বা #booking বা tel:..."
              className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-[#BFDBFE] bg-white text-xs text-[#12366A]"
            />
            <button
              type="button"
              onClick={applyLink}
              className="inline-flex items-center gap-1 px-3 h-[34px] rounded-lg bg-[#2563EB] text-white text-xs font-medium cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'যোগ' : 'Apply'}
            </button>
          </div>
        )}

        {/* Live editable WYSIWYG area */}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onBlur={emitChange}
          aria-label={placeholder || 'Rich text editor'}
          style={{
            fontFamily: previewFontFamily,
            fontSize: `${typography.fontSizePx}px`,
            fontWeight: typography.fontWeight,
            lineHeight: typography.lineHeight,
            letterSpacing: `${typography.letterSpacingEm}em`,
            textAlign: typography.textAlign,
            color: typography.textColor || '#334863',
          }}
          className="min-h-[140px] max-h-[360px] overflow-y-auto px-4 py-3 outline-none space-y-2 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-[#12366A] [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#12366A] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-[#60A5FA] [&_blockquote]:pl-3 [&_blockquote]:italic [&_a]:text-[#2563EB] [&_a]:underline"
        />
      </div>
    </div>
  );
}
