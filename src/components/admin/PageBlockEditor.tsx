import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Copy,
  Eye,
  EyeOff,
  Trash2,
  SlidersHorizontal,
  Plus,
  Upload,
  Star,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  BLOCK_TYPE_META,
  defaultBlockStyle,
  defaultImageConfig,
  defaultTableConfig,
  defaultTypographyStyle,
  defaultVideoGalleryConfig,
  extractPageAssetId,
} from '../../lib/pageBlocks';
import { extractYouTubeVideoId } from '../../lib/heroMedia';
import { RichTextEditor } from './RichTextEditor';
import type {
  BlockShadow,
  BlockStyle,
  BlockWidth,
  ImageConfig,
  PageBlock,
  TableConfig,
  TypographyStyle,
  VideoGalleryConfig,
} from '../../types';

const BG_SWATCHES = [
  { label: 'স্বচ্ছ', value: 'transparent' },
  { label: 'সাদা', value: '#FFFFFF' },
  { label: 'নীল আভা', value: '#F0F7FD' },
  { label: 'সবুজ আভা', value: '#F0FDF4' },
  { label: 'কমলা আভা', value: '#FFF7ED' },
  { label: 'বেগুনি আভা', value: '#F5F3FF' },
];

function ImageControls({
  pageId,
  image,
  onChange,
  pageAssets,
  onAssetUploaded,
}: {
  pageId: string;
  image: ImageConfig;
  onChange: (patch: Partial<ImageConfig>) => void;
  pageAssets: Record<string, string>;
  onAssetUploaded: (assetId: string, previewDataUrl: string) => void;
}) {
  const { lang, uploadPageBlockImage, notify } = useApp();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const assetId = extractPageAssetId(image.source);
  const previewSrc = assetId ? pageAssets[assetId] || '' : image.source;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    const res = await uploadPageBlockImage(pageId, file);
    setUploading(false);
    if (!res.ok || !res.source) {
      notify(res.error || (lang === 'bn' ? 'আপলোড ব্যর্থ হয়েছে।' : 'Upload failed.'), 'error');
      return;
    }
    const newId = extractPageAssetId(res.source);
    if (newId && res.previewDataUrl) {
      onAssetUploaded(newId, res.previewDataUrl);
    }
    onChange({ source: res.source });
    notify(
      lang === 'bn'
        ? 'ছবিটি অপ্টিমাইজ করে ব্লকে যুক্ত করা হয়েছে।'
        : 'Image optimized and added to block.',
      'success',
    );
  };

  return (
    <div className="space-y-3">
      {/* Preview */}
      {previewSrc && (
        <div className="rounded-xl overflow-hidden bg-[#EEF5FB] border border-[#DCE7F2] p-2">
          <div
            className="mx-auto overflow-hidden bg-white"
            style={{
              width: `${Math.max(30, Math.min(100, image.widthPercent))}%`,
              borderRadius: `${image.borderRadius}px`,
              aspectRatio: image.aspectRatio === 'auto' || image.aspectRatio === 'fixed' ? undefined : image.aspectRatio,
              height: image.aspectRatio === 'fixed' ? `${Math.min(260, image.fixedHeightPx)}px` : '180px',
            }}
          >
            <img
              src={previewSrc}
              alt={image.alt || 'Preview'}
              className="w-full h-full"
              style={{
                objectFit: image.objectFit,
                objectPosition: `center ${image.objectPosition}`,
                filter: `brightness(${image.brightness}%) contrast(${image.contrast}%) saturate(${image.saturation}%)`,
              }}
            />
          </div>
        </div>
      )}

      {/* Upload or URL */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={image.source}
          onChange={(e) => onChange({ source: e.target.value })}
          placeholder={lang === 'bn' ? 'https:// ছবির লিংক দিন অথবা আপলোড করুন' : 'Paste https:// URL or upload'}
          className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
        />
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFile} className="hidden" />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading
            ? lang === 'bn'
              ? 'আপলোড হচ্ছে...'
              : 'Uploading...'
            : lang === 'bn'
              ? 'ছবি আপলোড'
              : 'Upload Image'}
        </button>
      </div>

      {/* Size & Framing grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div>
          <label className="block text-[11px] text-[#5F738D] mb-1">
            {lang === 'bn' ? `প্রস্থ: ${image.widthPercent}%` : `Width: ${image.widthPercent}%`}
          </label>
          <input
            type="range"
            min={25}
            max={100}
            step={5}
            value={image.widthPercent}
            onChange={(e) => onChange({ widthPercent: Number(e.target.value) })}
            className="w-full accent-[#2563EB]"
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#5F738D] mb-1">
            {lang === 'bn' ? 'অনুপাত (Ratio)' : 'Aspect Ratio'}
          </label>
          <select
            value={image.aspectRatio}
            onChange={(e) => onChange({ aspectRatio: e.target.value as ImageConfig['aspectRatio'] })}
            className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white text-xs"
          >
            <option value="auto">{lang === 'bn' ? 'অটো (Natural)' : 'Auto'}</option>
            <option value="16/9">16:9 Wide</option>
            <option value="4/3">4:3 Standard</option>
            <option value="1/1">1:1 Square</option>
            <option value="21/9">21:9 Banner</option>
            <option value="fixed">{lang === 'bn' ? 'নির্দিষ্ট হাইট (px)' : 'Fixed px'}</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-[#5F738D] mb-1">
            {lang === 'bn' ? 'ফিট ধরন' : 'Fit'}
          </label>
          <select
            value={image.objectFit}
            onChange={(e) => onChange({ objectFit: e.target.value as ImageConfig['objectFit'] })}
            className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white text-xs"
          >
            <option value="cover">Cover</option>
            <option value="contain">Contain</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-[#5F738D] mb-1">
            {lang === 'bn' ? 'কর্নার রেডিয়াস (px)' : 'Radius (px)'}
          </label>
          <input
            type="number"
            min={0}
            max={32}
            value={image.borderRadius}
            onChange={(e) => onChange({ borderRadius: Math.max(0, Math.min(32, Number(e.target.value) || 0)) })}
            className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white text-xs tabular-nums"
          />
        </div>
      </div>

      {image.aspectRatio === 'fixed' && (
        <div className="max-w-[200px]">
          <label className="block text-[11px] text-[#5F738D] mb-1">
            {lang === 'bn' ? 'হাইট (px)' : 'Height (px)'}
          </label>
          <input
            type="number"
            min={160}
            max={720}
            value={image.fixedHeightPx}
            onChange={(e) => onChange({ fixedHeightPx: Math.max(160, Math.min(720, Number(e.target.value) || 360)) })}
            className="w-full min-h-[34px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs tabular-nums"
          />
        </div>
      )}

      {/* Photo editing sliders (Brightness, Contrast, Saturation) */}
      <div className="p-3 rounded-xl bg-white border border-[#DCE7F2] grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] text-[#5F738D]">
        <label className="block">
          <span>{lang === 'bn' ? `উজ্জ্বলতা: ${image.brightness}%` : `Brightness: ${image.brightness}%`}</span>
          <input
            type="range"
            min={70}
            max={130}
            value={image.brightness}
            onChange={(e) => onChange({ brightness: Number(e.target.value) })}
            className="w-full mt-1 accent-[#2563EB]"
          />
        </label>
        <label className="block">
          <span>{lang === 'bn' ? `কনট্রাস্ট: ${image.contrast}%` : `Contrast: ${image.contrast}%`}</span>
          <input
            type="range"
            min={80}
            max={130}
            value={image.contrast}
            onChange={(e) => onChange({ contrast: Number(e.target.value) })}
            className="w-full mt-1 accent-[#2563EB]"
          />
        </label>
        <label className="block">
          <span>{lang === 'bn' ? `রঙের গভীরতা: ${image.saturation}%` : `Saturation: ${image.saturation}%`}</span>
          <input
            type="range"
            min={0}
            max={150}
            value={image.saturation}
            onChange={(e) => onChange({ saturation: Number(e.target.value) })}
            className="w-full mt-1 accent-[#2563EB]"
          />
        </label>
      </div>

      {/* Caption & Alt */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          type="text"
          value={image.captionBn}
          onChange={(e) => onChange({ captionBn: e.target.value })}
          placeholder={lang === 'bn' ? 'ক্যাপশন (বাংলা)' : 'Caption (BN)'}
          className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs"
        />
        <input
          type="text"
          value={image.captionEn}
          onChange={(e) => onChange({ captionEn: e.target.value })}
          placeholder="Caption (EN)"
          className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs"
        />
        <input
          type="text"
          value={image.alt}
          onChange={(e) => onChange({ alt: e.target.value })}
          placeholder="Alt Text (SEO)"
          className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs"
        />
      </div>
    </div>
  );
}

function TableEditor({
  table,
  onChange,
  editLang,
}: {
  table: TableConfig;
  onChange: (next: TableConfig) => void;
  editLang: 'bn' | 'en';
}) {
  const { lang } = useApp();

  const addColumn = () => {
    if (table.columns.length >= 8) return;
    const colId = `c-${Date.now()}`;
    onChange({
      ...table,
      columns: [
        ...table.columns,
        { id: colId, labelBn: `কলাম ${table.columns.length + 1}`, labelEn: `Column ${table.columns.length + 1}`, align: 'left' },
      ],
      rows: table.rows.map((r) => ({
        ...r,
        cellsBn: [...r.cellsBn, ''],
        cellsEn: [...r.cellsEn, ''],
      })),
    });
  };

  const removeColumn = (cIdx: number) => {
    if (table.columns.length <= 1) return;
    onChange({
      ...table,
      columns: table.columns.filter((_, i) => i !== cIdx),
      rows: table.rows.map((r) => ({
        ...r,
        cellsBn: r.cellsBn.filter((_, i) => i !== cIdx),
        cellsEn: r.cellsEn.filter((_, i) => i !== cIdx),
      })),
    });
  };

  const addRow = () => {
    if (table.rows.length >= 30) return;
    onChange({
      ...table,
      rows: [
        ...table.rows,
        {
          id: `r-${Date.now()}`,
          cellsBn: table.columns.map(() => ''),
          cellsEn: table.columns.map(() => ''),
        },
      ],
    });
  };

  const removeRow = (rIdx: number) => {
    onChange({
      ...table,
      rows: table.rows.filter((_, i) => i !== rIdx),
    });
  };

  const moveRow = (rIdx: number, dir: -1 | 1) => {
    const target = rIdx + dir;
    if (target < 0 || target >= table.rows.length) return;
    const nextRows = [...table.rows];
    const tmp = nextRows[rIdx];
    nextRows[rIdx] = nextRows[target];
    nextRows[target] = tmp;
    onChange({ ...table, rows: nextRows });
  };

  const updateCell = (rIdx: number, cIdx: number, val: string) => {
    const key = editLang === 'bn' ? 'cellsBn' : 'cellsEn';
    onChange({
      ...table,
      rows: table.rows.map((r, i) => {
        if (i !== rIdx) return r;
        const nextCells = [...r[key]];
        nextCells[cIdx] = val;
        return { ...r, [key]: nextCells };
      }),
    });
  };

  return (
    <div className="space-y-3">
      {/* Table title & subtitle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          value={editLang === 'bn' ? table.titleBn : table.titleEn}
          onChange={(e) =>
            onChange(editLang === 'bn' ? { ...table, titleBn: e.target.value } : { ...table, titleEn: e.target.value })
          }
          placeholder={editLang === 'bn' ? 'টেবিলের শিরোনাম (বাংলা)' : 'Table Title (EN)'}
          className="min-h-[38px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm text-[#12366A]"
        />
        <input
          type="text"
          value={editLang === 'bn' ? table.subtitleBn : table.subtitleEn}
          onChange={(e) =>
            onChange(
              editLang === 'bn' ? { ...table, subtitleBn: e.target.value } : { ...table, subtitleEn: e.target.value },
            )
          }
          placeholder={editLang === 'bn' ? 'উপশিরোনাম (ঐচ্ছিক)' : 'Subtitle (Optional)'}
          className="min-h-[38px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs text-[#12366A]"
        />
      </div>

      {/* Style options */}
      <div className="p-3 rounded-xl bg-[#F0F7FD] border border-[#DCE7F2] grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
        <select
          value={table.styleVariant}
          onChange={(e) => onChange({ ...table, styleVariant: e.target.value as TableConfig['styleVariant'] })}
          className="min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white"
        >
          <option value="striped">{lang === 'bn' ? 'স্ট্রাইপড' : 'Striped'}</option>
          <option value="minimal">{lang === 'bn' ? 'মিনিমাল' : 'Minimal'}</option>
          <option value="bordered">{lang === 'bn' ? 'বর্ডারড' : 'Bordered'}</option>
          <option value="elevated">{lang === 'bn' ? 'এলিভেটেড' : 'Elevated'}</option>
        </select>
        <select
          value={table.headerTone}
          onChange={(e) => onChange({ ...table, headerTone: e.target.value as TableConfig['headerTone'] })}
          className="min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white"
        >
          <option value="navy">Header: Navy</option>
          <option value="blue">Header: Blue</option>
          <option value="sky">Header: Sky</option>
          <option value="green">Header: Green</option>
          <option value="orange">Header: Orange</option>
        </select>
        <select
          value={table.density}
          onChange={(e) => onChange({ ...table, density: e.target.value as TableConfig['density'] })}
          className="min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white"
        >
          <option value="compact">Compact</option>
          <option value="comfortable">Comfortable</option>
          <option value="spacious">Spacious</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#12366A] cursor-pointer">
          <input
            type="checkbox"
            checked={table.searchable}
            onChange={(e) => onChange({ ...table, searchable: e.target.checked })}
            className="accent-[#2563EB]"
          />
          {lang === 'bn' ? 'সার্চ বার' : 'Search Bar'}
        </label>
        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#12366A] cursor-pointer">
          <input
            type="checkbox"
            checked={table.stickyFirstCol}
            onChange={(e) => onChange({ ...table, stickyFirstCol: e.target.checked })}
            className="accent-[#2563EB]"
          />
          {lang === 'bn' ? '১ম কলাম স্টিকি' : 'Sticky 1st Col'}
        </label>
      </div>

      {/* Spreadsheet Grid */}
      <div className="overflow-x-auto rounded-xl border border-[#DCE7F2] bg-white">
        <table className="w-full border-collapse min-w-[520px] text-xs">
          <thead>
            <tr className="bg-[#EEF5FB] border-b border-[#DCE7F2]">
              <th className="w-16 px-2 py-2 text-[11px] text-[#5F738D]">#</th>
              {table.columns.map((col, cIdx) => (
                <th key={col.id} className="p-1.5 border-l border-[#DCE7F2] align-top">
                  <div className="space-y-1">
                    <input
                      type="text"
                      value={editLang === 'bn' ? col.labelBn : col.labelEn}
                      onChange={(e) =>
                        onChange({
                          ...table,
                          columns: table.columns.map((c, i) =>
                            i === cIdx
                              ? editLang === 'bn'
                                ? { ...c, labelBn: e.target.value }
                                : { ...c, labelEn: e.target.value }
                              : c,
                          ),
                        })
                      }
                      placeholder={`Col ${cIdx + 1}`}
                      className="w-full min-h-[30px] px-2 rounded border border-[#DCE7F2] bg-white font-semibold text-[#12366A]"
                    />
                    <div className="flex items-center justify-between gap-1">
                      <select
                        value={col.align}
                        onChange={(e) =>
                          onChange({
                            ...table,
                            columns: table.columns.map((c, i) =>
                              i === cIdx ? { ...c, align: e.target.value as 'left' | 'center' | 'right' } : c,
                            ),
                          })
                        }
                        className="text-[10px] px-1 py-0.5 rounded border border-[#DCE7F2] bg-white text-[#5F738D]"
                      >
                        <option value="left">L</option>
                        <option value="center">C</option>
                        <option value="right">R</option>
                      </select>
                      {table.columns.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeColumn(cIdx)}
                          className="text-[#DC2626] hover:bg-[#FEE2E2] p-0.5 rounded cursor-pointer"
                          title="Delete column"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rIdx) => (
              <tr key={row.id} className={`border-b border-[#EEF5FB] ${row.highlight ? 'bg-[#EFF6FF]' : ''}`}>
                <td className="px-1.5 py-1.5 align-middle">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...table,
                          rows: table.rows.map((r, i) =>
                            i === rIdx ? { ...r, highlight: !r.highlight } : r,
                          ),
                        })
                      }
                      title={lang === 'bn' ? 'হাইলাইট সারি' : 'Highlight row'}
                      className={`p-1 rounded cursor-pointer ${row.highlight ? 'text-[#2563EB]' : 'text-[#94A3B8]'}`}
                    >
                      <Star className={`w-3 h-3 ${row.highlight ? 'fill-[#2563EB]/30' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRow(rIdx, -1)}
                      disabled={rIdx === 0}
                      className="p-0.5 text-[#5F738D] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRow(rIdx, 1)}
                      disabled={rIdx === table.rows.length - 1}
                      className="p-0.5 text-[#5F738D] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRow(rIdx)}
                      className="p-0.5 text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </td>
                {table.columns.map((col, cIdx) => (
                  <td key={`${row.id}-${col.id}`} className="p-1 border-l border-[#EEF5FB]">
                    <input
                      type="text"
                      value={(editLang === 'bn' ? row.cellsBn[cIdx] : row.cellsEn[cIdx]) || ''}
                      onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                      placeholder="..."
                      className="w-full min-h-[30px] px-2 rounded border border-transparent hover:border-[#DCE7F2] focus:border-[#2563EB] bg-transparent outline-none text-[#12366A]"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={addRow}
          disabled={table.rows.length >= 30}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-xs font-medium hover:bg-[#DBEAFE] cursor-pointer disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" />
          {lang === 'bn' ? 'নতুন সারি (Row)' : 'Add Row'}
        </button>
        <button
          type="button"
          onClick={addColumn}
          disabled={table.columns.length >= 8}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F0FDF4] text-[#15803D] text-xs font-medium hover:bg-[#DCFCE7] cursor-pointer disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" />
          {lang === 'bn' ? 'নতুন কলাম (Column)' : 'Add Column'}
        </button>
      </div>
    </div>
  );
}

export function PageBlockEditorCard({
  pageId,
  block,
  index,
  total,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
  pageAssets,
  onAssetUploaded,
}: {
  pageId: string;
  block: PageBlock;
  index: number;
  total: number;
  onChange: (next: PageBlock) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  pageAssets: Record<string, string>;
  onAssetUploaded: (assetId: string, previewDataUrl: string) => void;
}) {
  const { lang } = useApp();
  const [editLang, setEditLang] = useState<'bn' | 'en'>(lang);
  const [collapsed, setCollapsed] = useState(false);
  const [showStylePanel, setShowStylePanel] = useState(false);

  const meta = BLOCK_TYPE_META[block.type];
  const st = block.style || defaultBlockStyle();
  const typo = block.typography || defaultTypographyStyle();

  const updateStyle = (patch: Partial<BlockStyle>) =>
    onChange({ ...block, style: { ...st, ...patch } });
  const updateTypo = (patch: Partial<TypographyStyle>) =>
    onChange({ ...block, typography: { ...typo, ...patch } });

  return (
    <div
      className={`rounded-2xl border overflow-hidden transition-colors ${
        block.visible !== false
          ? 'bg-[#F8FBFE] border-[#DCE7F2]'
          : 'bg-[#F1F5F9] border-dashed border-[#CBD5E1] opacity-80'
      }`}
    >
      {/* Card Header */}
      <div className="px-4 py-2.5 bg-white border-b border-[#DCE7F2] flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="inline-flex items-center gap-2 text-left cursor-pointer"
        >
          {collapsed ? <ChevronDown className="w-4 h-4 text-[#5F738D]" /> : <ChevronUp className="w-4 h-4 text-[#5F738D]" />}
          <span className="text-xs font-bold text-[#12366A] tabular-nums">
            {String(index + 1).padStart(2, '0')} · {lang === 'bn' ? meta.labelBn : meta.labelEn}
          </span>
          {block.visible === false && (
            <span className="text-[11px] text-[#64748B]">
              ({lang === 'bn' ? 'লুকানো' : 'Hidden'})
            </span>
          )}
        </button>

        <div className="flex items-center gap-1">
          {block.type !== 'image' && block.type !== 'divider' && (
            <div className="inline-flex rounded-lg bg-[#EEF5FB] p-0.5 mr-1 text-[11px]">
              <button
                type="button"
                onClick={() => setEditLang('bn')}
                className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                  editLang === 'bn' ? 'bg-white text-[#12366A] shadow-xs' : 'text-[#5F738D]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setEditLang('en')}
                className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                  editLang === 'en' ? 'bg-white text-[#12366A] shadow-xs' : 'text-[#5F738D]'
                }`}
              >
                EN
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowStylePanel((s) => !s)}
            title={lang === 'bn' ? 'ডিজাইন ও স্পেসিং' : 'Design & Spacing'}
            className={`p-1.5 rounded-lg cursor-pointer ${
              showStylePanel ? 'bg-[#2563EB] text-white' : 'text-[#5F738D] hover:bg-[#EEF5FB]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button type="button" disabled={index === 0} onClick={() => onMove(-1)} className="p-1.5 rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] disabled:opacity-30 cursor-pointer" title="Move up">
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button type="button" disabled={index === total - 1} onClick={() => onMove(1)} className="p-1.5 rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] disabled:opacity-30 cursor-pointer" title="Move down">
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onDuplicate} className="p-1.5 rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer" title="Duplicate">
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onChange({ ...block, visible: block.visible === false })} className="p-1.5 rounded-lg text-[#5F738D] hover:bg-[#EEF5FB] cursor-pointer" title="Toggle visibility">
            {block.visible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          <button type="button" onClick={onDelete} className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer" title="Delete block">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Universal Style / Spacing Panel */}
      {!collapsed && showStylePanel && (
        <div className="p-4 bg-[#EEF5FB]/60 border-b border-[#DCE7F2] space-y-3 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">Padding Top (px)</label>
              <input type="number" min={0} max={120} value={st.paddingTop} onChange={(e) => updateStyle({ paddingTop: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })} className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white tabular-nums" />
            </div>
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">Padding Bot (px)</label>
              <input type="number" min={0} max={120} value={st.paddingBottom} onChange={(e) => updateStyle({ paddingBottom: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })} className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white tabular-nums" />
            </div>
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">Padding X (px)</label>
              <input type="number" min={0} max={80} value={st.paddingX} onChange={(e) => updateStyle({ paddingX: Math.max(0, Math.min(80, Number(e.target.value) || 0)) })} className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white tabular-nums" />
            </div>
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">Margin Bot (px)</label>
              <input type="number" min={0} max={120} value={st.marginBottom} onChange={(e) => updateStyle({ marginBottom: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })} className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white tabular-nums" />
            </div>
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">{lang === 'bn' ? 'প্রস্থ (Width)' : 'Max Width'}</label>
              <select value={st.maxWidth} onChange={(e) => updateStyle({ maxWidth: e.target.value as BlockWidth })} className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white">
                <option value="narrow">Narrow (680px)</option>
                <option value="medium">Medium (920px)</option>
                <option value="wide">Wide (1152px)</option>
                <option value="full">Full Width</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">{lang === 'bn' ? 'ব্যাকগ্রাউন্ড রঙ' : 'Background'}</label>
              <div className="flex items-center gap-1.5 flex-wrap">
                {BG_SWATCHES.map((sw) => (
                  <button
                    key={sw.value}
                    type="button"
                    title={sw.label}
                    onClick={() => updateStyle({ bgColor: sw.value })}
                    className={`w-6 h-6 rounded-md border cursor-pointer ${st.bgColor === sw.value ? 'ring-2 ring-[#2563EB]' : 'border-[#CBD5E1]'}`}
                    style={{ backgroundColor: sw.value === 'transparent' ? '#FFFFFF' : sw.value }}
                  />
                ))}
                <input
                  type="color"
                  value={st.bgColor.startsWith('#') ? st.bgColor : '#FFFFFF'}
                  onChange={(e) => updateStyle({ bgColor: e.target.value })}
                  className="w-6 h-6 border-0 bg-transparent p-0 cursor-pointer"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">{lang === 'bn' ? 'বর্ডার রঙ' : 'Border'}</label>
              <select
                value={st.borderColor}
                onChange={(e) => updateStyle({ borderColor: e.target.value })}
                className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white"
              >
                <option value="transparent">{lang === 'bn' ? 'কোনো বর্ডার নয়' : 'None'}</option>
                <option value="#DCE7F2">Soft Blue (#DCE7F2)</option>
                <option value="#BFDBFE">Blue Tint (#BFDBFE)</option>
                <option value="#BBF7D0">Green Tint (#BBF7D0)</option>
                <option value="#FED7AA">Orange Tint (#FED7AA)</option>
                <option value="#CBD5E1">Neutral (#CBD5E1)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">Radius (px)</label>
              <input type="number" min={0} max={32} value={st.borderRadius} onChange={(e) => updateStyle({ borderRadius: Math.max(0, Math.min(32, Number(e.target.value) || 0)) })} className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white tabular-nums" />
            </div>
            <div>
              <label className="block text-[11px] text-[#5F738D] mb-1">Shadow</label>
              <select value={st.shadow} onChange={(e) => updateStyle({ shadow: e.target.value as BlockShadow })} className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white">
                <option value="none">None</option>
                <option value="soft">Soft</option>
                <option value="medium">Medium</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Block Body */}
      {!collapsed && (
        <div className="p-4 space-y-3">
          {block.type === 'rich_text' && (
            <RichTextEditor
              value={editLang === 'bn' ? block.richBn || [] : block.richEn || []}
              onChange={(nodes) =>
                onChange(editLang === 'bn' ? { ...block, richBn: nodes } : { ...block, richEn: nodes })
              }
              typography={typo}
              onTypographyChange={updateTypo}
            />
          )}

          {block.type === 'image' && (
            <ImageControls
              pageId={pageId}
              image={block.image || defaultImageConfig()}
              onChange={(patch) =>
                onChange({ ...block, image: { ...(block.image || defaultImageConfig()), ...patch } })
              }
              pageAssets={pageAssets}
              onAssetUploaded={onAssetUploaded}
            />
          )}

          {block.type === 'video_gallery' && (
            <VideoGalleryEditor
              gallery={block.videoGallery || defaultVideoGalleryConfig()}
              onChange={(next) => onChange({ ...block, videoGallery: next })}
              editLang={editLang}
            />
          )}

          {block.type === 'table' && (
            <TableEditor
              table={block.table || defaultTableConfig()}
              onChange={(tbl) => onChange({ ...block, table: tbl })}
              editLang={editLang}
            />
          )}

          {block.type === 'split_media' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <select
                  value={block.splitLayout || 'image-left'}
                  onChange={(e) => onChange({ ...block, splitLayout: e.target.value as 'image-left' | 'image-right' })}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white"
                >
                  <option value="image-left">{lang === 'bn' ? 'ছবি বামে, লেখা ডানে' : 'Image Left'}</option>
                  <option value="image-right">{lang === 'bn' ? 'লেখা বামে, ছবি ডানে' : 'Image Right'}</option>
                </select>
                <select
                  value={block.splitRatio || '50-50'}
                  onChange={(e) => onChange({ ...block, splitRatio: e.target.value as '40-60' | '50-50' | '60-40' })}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white"
                >
                  <option value="40-60">40% Image / 60% Text</option>
                  <option value="50-50">50% / 50%</option>
                  <option value="60-40">60% Image / 40% Text</option>
                </select>
              </div>
              <ImageControls
                pageId={pageId}
                image={block.image || defaultImageConfig({ aspectRatio: '4/3' })}
                onChange={(patch) =>
                  onChange({ ...block, image: { ...(block.image || defaultImageConfig()), ...patch } })
                }
                pageAssets={pageAssets}
                onAssetUploaded={onAssetUploaded}
              />
              <RichTextEditor
                value={editLang === 'bn' ? block.richBn || [] : block.richEn || []}
                onChange={(nodes) =>
                  onChange(editLang === 'bn' ? { ...block, richBn: nodes } : { ...block, richEn: nodes })
                }
                typography={typo}
                onTypographyChange={updateTypo}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={editLang === 'bn' ? block.ctaLabelBn || '' : block.ctaLabelEn || ''}
                  onChange={(e) =>
                    onChange(
                      editLang === 'bn'
                        ? { ...block, ctaLabelBn: e.target.value }
                        : { ...block, ctaLabelEn: e.target.value },
                    )
                  }
                  placeholder={lang === 'bn' ? 'ঐচ্ছিক বাটনের লেখা' : 'Optional button label'}
                  className="min-h-[36px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs"
                />
                <input
                  type="text"
                  value={block.ctaTarget || ''}
                  onChange={(e) => onChange({ ...block, ctaTarget: e.target.value })}
                  placeholder="#booking / https://..."
                  className="min-h-[36px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-xs"
                />
              </div>
            </div>
          )}

          {block.type === 'callout' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={block.calloutTone || 'info'}
                  onChange={(e) => {
                    const tone = e.target.value as NonNullable<PageBlock['calloutTone']>;
                    const toneBg =
                      tone === 'calm'
                        ? '#F0FDF4'
                        : tone === 'warm'
                          ? '#FFF7ED'
                          : tone === 'note'
                            ? '#F5F3FF'
                            : tone === 'neutral'
                              ? '#F8FAFC'
                              : '#EFF6FF';
                    const toneBorder =
                      tone === 'calm'
                        ? '#BBF7D0'
                        : tone === 'warm'
                          ? '#FED7AA'
                          : tone === 'note'
                            ? '#DDD6FE'
                            : tone === 'neutral'
                              ? '#CBD5E1'
                              : '#BFDBFE';
                    onChange({
                      ...block,
                      calloutTone: tone,
                      style: { ...st, bgColor: toneBg, borderColor: toneBorder },
                    });
                  }}
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs"
                >
                  <option value="info">Info (Blue)</option>
                  <option value="calm">Calm (Green)</option>
                  <option value="warm">Warm Notice (Orange)</option>
                  <option value="note">Tip (Purple)</option>
                  <option value="neutral">Neutral (Slate)</option>
                </select>
                <input
                  type="text"
                  value={editLang === 'bn' ? block.calloutTitleBn || '' : block.calloutTitleEn || ''}
                  onChange={(e) =>
                    onChange(
                      editLang === 'bn'
                        ? { ...block, calloutTitleBn: e.target.value }
                        : { ...block, calloutTitleEn: e.target.value },
                    )
                  }
                  placeholder={lang === 'bn' ? 'শিরোনাম' : 'Callout title'}
                  className="sm:col-span-2 min-h-[38px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm"
                />
              </div>
              <RichTextEditor
                value={editLang === 'bn' ? block.richBn || [] : block.richEn || []}
                onChange={(nodes) =>
                  onChange(editLang === 'bn' ? { ...block, richBn: nodes } : { ...block, richEn: nodes })
                }
                typography={typo}
                onTypographyChange={updateTypo}
                showTypographyControls={false}
              />
            </div>
          )}

          {block.type === 'faq' && (
            <div className="space-y-3">
              <input
                type="text"
                value={editLang === 'bn' ? block.faqTitleBn || '' : block.faqTitleEn || ''}
                onChange={(e) =>
                  onChange(
                    editLang === 'bn'
                      ? { ...block, faqTitleBn: e.target.value }
                      : { ...block, faqTitleEn: e.target.value },
                  )
                }
                placeholder={lang === 'bn' ? 'FAQ সেকশনের শিরোনাম' : 'FAQ section title'}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm font-medium"
              />
              {(block.faqs || []).map((faq, fIdx) => (
                <div key={faq.id} className="p-3 rounded-xl bg-white border border-[#DCE7F2] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editLang === 'bn' ? faq.qBn : faq.qEn}
                      onChange={(e) =>
                        onChange({
                          ...block,
                          faqs: (block.faqs || []).map((x, i) =>
                            i === fIdx
                              ? editLang === 'bn'
                                ? { ...x, qBn: e.target.value }
                                : { ...x, qEn: e.target.value }
                              : x,
                          ),
                        })
                      }
                      placeholder={lang === 'bn' ? 'প্রশ্ন লিখুন' : 'Question'}
                      className="flex-1 min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] text-xs font-medium"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...block,
                          faqs: (block.faqs || []).filter((_, i) => i !== fIdx),
                        })
                      }
                      className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={editLang === 'bn' ? faq.aBn : faq.aEn}
                    onChange={(e) =>
                      onChange({
                        ...block,
                        faqs: (block.faqs || []).map((x, i) =>
                          i === fIdx
                            ? editLang === 'bn'
                              ? { ...x, aBn: e.target.value }
                              : { ...x, aEn: e.target.value }
                            : x,
                        ),
                      })
                    }
                    placeholder={lang === 'bn' ? 'উত্তর লিখুন' : 'Answer'}
                    className="w-full p-2.5 rounded-lg border border-[#DCE7F2] text-xs"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...block,
                    faqs: [
                      ...(block.faqs || []),
                      { id: `faq-${Date.now()}`, qBn: '', qEn: '', aBn: '', aEn: '' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'নতুন প্রশ্ন যোগ করুন' : 'Add FAQ Row'}
              </button>
            </div>
          )}

          {block.type === 'cta' && (
            <div className="space-y-2.5">
              <input
                type="text"
                value={editLang === 'bn' ? block.ctaTitleBn || '' : block.ctaTitleEn || ''}
                onChange={(e) =>
                  onChange(
                    editLang === 'bn'
                      ? { ...block, ctaTitleBn: e.target.value }
                      : { ...block, ctaTitleEn: e.target.value },
                  )
                }
                placeholder={lang === 'bn' ? 'CTA শিরোনাম' : 'CTA headline'}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm"
              />
              <textarea
                rows={2}
                value={editLang === 'bn' ? block.ctaSubtitleBn || '' : block.ctaSubtitleEn || ''}
                onChange={(e) =>
                  onChange(
                    editLang === 'bn'
                      ? { ...block, ctaSubtitleBn: e.target.value }
                      : { ...block, ctaSubtitleEn: e.target.value },
                  )
                }
                placeholder={lang === 'bn' ? 'সংক্ষিপ্ত বার্তা' : 'Short subtitle'}
                className="w-full p-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <input
                  type="text"
                  value={editLang === 'bn' ? block.ctaLabelBn || '' : block.ctaLabelEn || ''}
                  onChange={(e) =>
                    onChange(
                      editLang === 'bn'
                        ? { ...block, ctaLabelBn: e.target.value }
                        : { ...block, ctaLabelEn: e.target.value },
                    )
                  }
                  placeholder={lang === 'bn' ? 'বাটনের লেখা' : 'Button label'}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white"
                />
                <input
                  type="text"
                  value={block.ctaTarget || ''}
                  onChange={(e) => onChange({ ...block, ctaTarget: e.target.value })}
                  placeholder="#booking"
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white"
                />
                <select
                  value={block.ctaVariant || 'primary'}
                  onChange={(e) => onChange({ ...block, ctaVariant: e.target.value as 'primary' | 'outline' | 'soft' })}
                  className="min-h-[36px] px-2 rounded-lg border border-[#DCE7F2] bg-white"
                >
                  <option value="primary">Primary Blue</option>
                  <option value="outline">Outline</option>
                  <option value="soft">Soft Sky</option>
                </select>
                <select
                  value={block.ctaAlign || 'center'}
                  onChange={(e) => onChange({ ...block, ctaAlign: e.target.value as 'left' | 'center' | 'right' })}
                  className="min-h-[36px] px-2 rounded-lg border border-[#DCE7F2] bg-white"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>
          )}

          {block.type === 'divider' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] text-[#5F738D] mb-1">
                  {lang === 'bn' ? `উচ্চতা: ${block.dividerHeightPx ?? 36}px` : `Height: ${block.dividerHeightPx ?? 36}px`}
                </label>
                <input
                  type="range"
                  min={12}
                  max={120}
                  value={block.dividerHeightPx ?? 36}
                  onChange={(e) => onChange({ ...block, dividerHeightPx: Number(e.target.value) })}
                  className="w-full accent-[#2563EB]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5F738D] mb-1">{lang === 'bn' ? 'রেখার ধরন' : 'Line Style'}</label>
                <select
                  value={block.dividerLineStyle || 'gradient'}
                  onChange={(e) => onChange({ ...block, dividerLineStyle: e.target.value as PageBlock['dividerLineStyle'] })}
                  className="w-full min-h-[34px] px-2 rounded-lg border border-[#DCE7F2] bg-white"
                >
                  <option value="gradient">Soft Gradient</option>
                  <option value="solid">Solid Line</option>
                  <option value="dashed">Dashed Line</option>
                  <option value="none">Blank Spacer</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#5F738D] mb-1">{lang === 'bn' ? 'রঙ' : 'Color'}</label>
                <input
                  type="color"
                  value={block.dividerColor || '#CBD5E1'}
                  onChange={(e) => onChange({ ...block, dividerColor: e.target.value })}
                  className="w-full h-[34px] rounded-lg border border-[#DCE7F2] bg-white p-1 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function VideoGalleryEditor({
  gallery,
  onChange,
  editLang,
}: {
  gallery: VideoGalleryConfig;
  onChange: (next: VideoGalleryConfig) => void;
  editLang: 'bn' | 'en';
}) {
  const { lang } = useApp();
  const [urlInputs, setUrlInputs] = useState<Record<string, string>>({});

  const addVideo = () => {
    if (gallery.items.length >= 12) return;
    onChange({
      ...gallery,
      items: [
        ...gallery.items,
        {
          id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          youtubeVideoId: '',
          titleBn: '',
          titleEn: '',
          descBn: '',
          descEn: '',
        },
      ],
    });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <input
          type="text"
          value={editLang === 'bn' ? gallery.titleBn : gallery.titleEn}
          onChange={(e) =>
            onChange(
              editLang === 'bn'
                ? { ...gallery, titleBn: e.target.value }
                : { ...gallery, titleEn: e.target.value },
            )
          }
          placeholder={lang === 'bn' ? 'গ্যালারি শিরোনাম' : 'Gallery title'}
          className="sm:col-span-2 min-h-[38px] px-3 rounded-lg border border-[#DCE7F2] bg-white text-sm"
        />
        <select
          value={gallery.columns}
          onChange={(e) =>
            onChange({ ...gallery, columns: Number(e.target.value) as 1 | 2 | 3 })
          }
          className="min-h-[38px] px-2.5 rounded-lg border border-[#DCE7F2] bg-white text-xs"
        >
          <option value={1}>1 Column</option>
          <option value={2}>2 Columns</option>
          <option value={3}>3 Columns</option>
        </select>
      </div>

      {gallery.items.map((item, idx) => {
        const rawInput = urlInputs[item.id] ?? (item.youtubeVideoId ? `https://youtu.be/${item.youtubeVideoId}` : '');
        const validId = item.youtubeVideoId;
        return (
          <div key={item.id} className="p-3 rounded-xl bg-white border border-[#DCE7F2] space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={rawInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setUrlInputs((prev) => ({ ...prev, [item.id]: val }));
                  const extracted = extractYouTubeVideoId(val);
                  onChange({
                    ...gallery,
                    items: gallery.items.map((x, i) =>
                      i === idx ? { ...x, youtubeVideoId: extracted } : x,
                    ),
                  });
                }}
                placeholder="https://www.youtube.com/watch?v=... বা Video ID"
                className="flex-1 min-h-[36px] px-2.5 rounded-lg border border-[#DCE7F2] text-xs"
              />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...gallery,
                    items: gallery.items.filter((_, i) => i !== idx),
                  })
                }
                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            {rawInput && !validId && (
              <p className="text-[11px] text-[#B91C1C]">
                {lang === 'bn' ? 'সঠিক YouTube লিংক বা ১১ অক্ষরের ভিডিও আইডি দিন।' : 'Enter a valid YouTube URL or 11-char video ID.'}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={editLang === 'bn' ? item.titleBn : item.titleEn}
                onChange={(e) =>
                  onChange({
                    ...gallery,
                    items: gallery.items.map((x, i) =>
                      i === idx
                        ? editLang === 'bn'
                          ? { ...x, titleBn: e.target.value }
                          : { ...x, titleEn: e.target.value }
                        : x,
                    ),
                  })
                }
                placeholder={lang === 'bn' ? 'ভিডিও শিরোনাম' : 'Video title'}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE7F2] text-xs"
              />
              <input
                type="text"
                value={editLang === 'bn' ? item.descBn : item.descEn}
                onChange={(e) =>
                  onChange({
                    ...gallery,
                    items: gallery.items.map((x, i) =>
                      i === idx
                        ? editLang === 'bn'
                          ? { ...x, descBn: e.target.value }
                          : { ...x, descEn: e.target.value }
                        : x,
                    ),
                  })
                }
                placeholder={lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Short description'}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE7F2] text-xs"
              />
            </div>
          </div>
        );
      })}

      <button
        type="button"
        disabled={gallery.items.length >= 12}
        onClick={addVideo}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-xs font-medium cursor-pointer disabled:opacity-40"
      >
        <Plus className="w-3.5 h-3.5" />
        {lang === 'bn' ? 'নতুন YouTube ভিডিও যোগ করুন' : 'Add YouTube Video'}
      </button>
    </div>
  );
}
