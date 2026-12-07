import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  compressPinnedImage,
  createPinnedCardId,
  estimateDataUrlBytes,
  loadPinnedCards,
  MAX_PINNED_CARDS,
  savePinnedCards,
  type PinnedCardItem,
} from '../utils/pinnedCardStorage';
import { acquireBodyScrollLock } from '../utils/scrollLock';

interface EditorState {
  mode: 'add' | 'edit';
  editingId?: string;
  title: string;
  dataUrl: string;
  byteSize: number;
}

export function PinnedCardWidget() {
  const [cards, setCards] = useState<PinnedCardItem[]>(() => loadPinnedCards());
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<EditorState | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickerTargetRef = useRef<'add' | 'replace-in-editor'>('add');

  useEffect(() => {
    if (lightboxIndex === null && !editorState) return;
    return acquireBodyScrollLock();
  }, [lightboxIndex, editorState]);

  // Keyboard navigation in lightbox (ArrowLeft, ArrowRight, Escape)
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft' && cards.length > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + cards.length) % cards.length,
        );
      } else if (e.key === 'ArrowRight' && cards.length > 1) {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % cards.length));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cards.length, lightboxIndex]);

  const openPickerForNewCard = () => {
    if (cards.length >= MAX_PINNED_CARDS) return;
    setErrorMsg('');
    setConfirmDeleteId(null);
    pickerTargetRef.current = 'add';
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const openPickerToReplaceInEditor = () => {
    setErrorMsg('');
    pickerTargetRef.current = 'replace-in-editor';
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }

    setIsProcessing(true);
    setErrorMsg('');
    try {
      const compressed = await compressPinnedImage(file);
      if (pickerTargetRef.current === 'replace-in-editor') {
        setEditorState((prev) =>
          prev
            ? {
                ...prev,
                dataUrl: compressed.dataUrl,
                byteSize: compressed.byteSize,
              }
            : null,
        );
      } else {
        const defaultTitle =
          cards.length === 0 ? 'UPI QR' : cards.length === 1 ? 'Secondary QR' : 'ID Card';
        setEditorState({
          mode: 'add',
          title: defaultTitle,
          dataUrl: compressed.dataUrl,
          byteSize: compressed.byteSize,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to process this image. Please try another picture.',
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenEdit = (card: PinnedCardItem) => {
    setErrorMsg('');
    setConfirmDeleteId(null);
    setEditorState({
      mode: 'edit',
      editingId: card.id,
      title: card.title,
      dataUrl: card.dataUrl,
      byteSize: estimateDataUrlBytes(card.dataUrl),
    });
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorState) return;

    const cleanTitle = editorState.title.trim().slice(0, 48) || 'My UPI QR';
    let nextCards: PinnedCardItem[];

    if (editorState.mode === 'add') {
      if (cards.length >= MAX_PINNED_CARDS) {
        setErrorMsg(`Maximum of ${MAX_PINNED_CARDS} quick cards reached.`);
        return;
      }
      const created: PinnedCardItem = {
        id: createPinnedCardId(),
        title: cleanTitle,
        dataUrl: editorState.dataUrl,
        updatedAt: Date.now(),
      };
      nextCards = [...cards, created];
    } else {
      nextCards = cards.map((item) =>
        item.id === editorState.editingId
          ? {
              ...item,
              title: cleanTitle,
              dataUrl: editorState.dataUrl,
              updatedAt: Date.now(),
            }
          : item,
      );
    }

    const saved = savePinnedCards(nextCards);
    if (!saved) {
      setErrorMsg('Storage is full. Please delete an older card or free browser space.');
      return;
    }

    setCards(nextCards);
    setEditorState(null);
    setErrorMsg('');
  };

  const handleConfirmDelete = (id: string) => {
    const nextCards = cards.filter((item) => item.id !== id);
    savePinnedCards(nextCards);
    setCards(nextCards);
    setConfirmDeleteId(null);
    setLightboxIndex(null);
    setErrorMsg('');
  };

  const activeLightboxCard =
    lightboxIndex !== null && cards[lightboxIndex] ? cards[lightboxIndex] : null;
  const pendingDeleteCard = confirmDeleteId
    ? cards.find((c) => c.id === confirmDeleteId) || null
    : null;

  return (
    <>
      <section
        aria-label="Quick Cards and QRs"
        className="rounded-2xl bg-white dark:bg-[#1A1D24] border border-slate-200 dark:border-[#262A34] p-4 sm:p-5 space-y-3.5"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Header: Title (X/3) + Add Picture Button when < 3 */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              Quick Cards &amp; QRs ({cards.length}/{MAX_PINNED_CARDS})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {cards.length === 0
                ? 'Store up to 3 QRs or ID cards offline'
                : 'Tap any card to open bright full-screen view'}
            </p>
          </div>

          {cards.length < MAX_PINNED_CARDS && (
            <button
              type="button"
              onClick={openPickerForNewCard}
              disabled={isProcessing}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#3B82F6] hover:bg-blue-600 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isProcessing ? 'Preparing...' : '+ Add Picture'}</span>
            </button>
          )}
        </div>

        {/* Empty State vs Compact 3-Column Strip */}
        {cards.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-300 dark:border-[#2E3442] bg-slate-50/70 dark:bg-[#14171D] p-5 text-center">
            <div className="mx-auto w-11 h-11 rounded-full bg-blue-500/12 text-[#3B82F6] flex items-center justify-center">
              <Upload className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pin UPI QR or Important Card
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
              Keep your payment QR, secondary QR, or bus pass 1-tap away offline
            </p>
            <button
              type="button"
              onClick={openPickerForNewCard}
              disabled={isProcessing}
              className="mt-4 min-h-[44px] px-4 py-2 rounded-xl bg-[#3B82F6] hover:bg-blue-600 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
              <span>{isProcessing ? 'Preparing...' : '+ Add Picture'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {cards.map((card, index) => (
              <div
                key={card.id}
                className="rounded-xl border border-slate-200 dark:border-[#262A34] bg-slate-50/60 dark:bg-[#14171D] p-1.5 sm:p-2.5 flex flex-col gap-1.5 min-w-0"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  aria-label={`View ${card.title} full screen`}
                  className="group aspect-square w-full rounded-lg bg-white border border-slate-200 dark:border-[#262A34] p-1.5 flex items-center justify-center overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
                >
                  <img
                    src={card.dataUrl}
                    alt={card.title}
                    className="max-h-full max-w-full object-contain rounded transition-transform duration-150 group-hover:scale-[1.03]"
                  />
                </button>

                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 text-center truncate px-0.5">
                  {card.title}
                </p>

                <div className="flex items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(card)}
                    aria-label={`Edit title or replace ${card.title}`}
                    title="Edit Title / Replace"
                    className="flex-1 min-h-[44px] rounded-lg border border-slate-200 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] hover:bg-slate-100 dark:hover:bg-[#222630] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(card.id)}
                    aria-label={`Delete ${card.title}`}
                    title="Delete"
                    className="flex-1 min-h-[44px] rounded-lg border border-red-500/25 bg-red-500/10 hover:bg-red-500/18 text-[#EF4444] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Inline Delete Confirmation */}
        {pendingDeleteCard && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-red-700 dark:text-red-300 truncate">
              Remove &ldquo;{pendingDeleteCard.title}&rdquo;?
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Keep
              </button>
              <button
                type="button"
                onClick={() => handleConfirmDelete(pendingDeleteCard.id)}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#EF4444] hover:bg-red-600 text-xs font-semibold text-white cursor-pointer"
              >
                Yes, Remove
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="text-xs font-medium text-[#EF4444]" role="alert">
            {errorMsg}
          </p>
        )}
      </section>

      {/* Add / Edit Title / Replace Image Sheet */}
      {editorState && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-card-editor-title"
          onClick={() => setEditorState(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-[#1A1D24] border-t sm:border border-slate-200 dark:border-[#262A34] rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="px-5 pt-2 sm:pt-4 pb-3 border-b border-slate-100 dark:border-[#262A34] flex items-center justify-between shrink-0">
              <h2
                id="pin-card-editor-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {editorState.mode === 'add' ? 'Save Quick Card' : 'Edit Card'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorState(null)}
                aria-label="Close"
                className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditor} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 space-y-4 overflow-y-auto overscroll-contain scroll-pan-y flex-1">
                <div className="rounded-xl bg-white border border-slate-200 p-3 flex flex-col items-center justify-center gap-2">
                  <img
                    src={editorState.dataUrl}
                    alt="Card preview"
                    className="max-h-44 w-auto object-contain rounded-lg"
                  />
                  <div className="flex items-center justify-between w-full gap-2 pt-1">
                    <span className="text-xs text-slate-500 tabular-nums">
                      Offline size: {Math.max(1, Math.round(editorState.byteSize / 1024))} KB
                    </span>
                    <button
                      type="button"
                      onClick={openPickerToReplaceInEditor}
                      disabled={isProcessing}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isProcessing ? 'Preparing...' : 'Replace Picture'}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pinned-card-title-input"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                  >
                    Card Title
                  </label>
                  <input
                    id="pinned-card-title-input"
                    type="text"
                    maxLength={48}
                    placeholder="e.g. UPI QR, GPay QR, ID Card"
                    value={editorState.title}
                    onChange={(e) =>
                      setEditorState((prev) =>
                        prev ? { ...prev, title: e.target.value } : null,
                      )
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111318] border border-slate-200 dark:border-[#262A34] text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>

              <div className="px-5 pt-3 pb-safe border-t border-slate-100 dark:border-[#262A34] bg-white dark:bg-[#1A1D24] flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditorState(null)}
                  className="min-h-[48px] px-5 rounded-xl border border-slate-200 dark:border-[#262A34] text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#3B82F6] hover:bg-blue-600 text-sm font-semibold text-white cursor-pointer"
                >
                  {editorState.mode === 'add' ? 'Pin Offline' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* High-Contrast White Full-Screen Lightbox Viewer with Next/Previous Switcher */}
      {activeLightboxCard && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-[70] bg-white text-slate-900 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-lightbox-title"
        >
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-white pt-safe">
            <div className="min-w-0">
              <h2 id="qr-lightbox-title" className="text-base font-bold text-slate-900 truncate">
                {activeLightboxCard.title}
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                Card {lightboxIndex + 1} of {cards.length} · High-contrast QR view
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>

          <div
            className="flex-1 min-h-0 overflow-auto p-4 sm:p-8 flex items-center justify-center bg-white"
            onClick={() => setLightboxIndex(null)}
          >
            <img
              src={activeLightboxCard.dataUrl}
              alt={activeLightboxCard.title}
              onClick={(e) => e.stopPropagation()}
              className="max-h-full max-w-full object-contain rounded-xl shadow-sm border border-slate-100"
            />
          </div>

          {cards.length > 1 && (
            <div className="px-4 py-3 pb-safe border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + cards.length) % cards.length)
                }
                className="min-h-[48px] px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <span className="text-xs font-medium text-slate-600 tabular-nums truncate">
                {lightboxIndex + 1} / {cards.length}
              </span>

              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % cards.length)}
                className="min-h-[48px] px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
