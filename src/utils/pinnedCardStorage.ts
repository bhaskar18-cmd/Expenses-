export const PINNED_CARDS_STORAGE_KEY = 'rp_pinned_cards';
const LEGACY_PINNED_CARD_KEY = 'rupeepulse_pinned_qr_card_v1';
export const MAX_PINNED_CARDS = 3;

export interface PinnedCardItem {
  id: string;
  title: string;
  dataUrl: string;
  updatedAt: number;
}

export function createPinnedCardId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `card_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeCard(raw: unknown): PinnedCardItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.dataUrl !== 'string' || !obj.dataUrl.startsWith('data:image/')) {
    return null;
  }
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim().slice(0, 48)
      : 'My UPI QR';
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim()
      : createPinnedCardId();
  const updatedAt = Number.isFinite(Number(obj.updatedAt))
    ? Number(obj.updatedAt)
    : Date.now();

  return {
    id,
    title,
    dataUrl: obj.dataUrl,
    updatedAt,
  };
}

export function loadPinnedCards(): PinnedCardItem[] {
  try {
    const raw = window.localStorage.getItem(PINNED_CARDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map(sanitizeCard)
          .filter((item): item is PinnedCardItem => item !== null)
          .slice(0, MAX_PINNED_CARDS);
      }
    }

    // Automatically migrate legacy single-card entry into Slot 1
    const legacyRaw = window.localStorage.getItem(LEGACY_PINNED_CARD_KEY);
    if (legacyRaw) {
      const legacyCard = sanitizeCard(JSON.parse(legacyRaw));
      if (legacyCard) {
        const migrated = [legacyCard];
        savePinnedCards(migrated);
        window.localStorage.removeItem(LEGACY_PINNED_CARD_KEY);
        return migrated;
      }
    }

    return [];
  } catch {
    return [];
  }
}

export function savePinnedCards(cards: PinnedCardItem[]): boolean {
  try {
    const trimmed = cards.slice(0, MAX_PINNED_CARDS);
    window.localStorage.setItem(PINNED_CARDS_STORAGE_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    return false;
  }
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.round(base64Len * 0.75);
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      // Fallback to FileReader data URL for Android WebView compatibility
      const reader = new FileReader();
      reader.onload = () => {
        const fallbackImg = new Image();
        fallbackImg.onload = () => resolve(fallbackImg);
        fallbackImg.onerror = () => reject(new Error('Could not read the selected image.'));
        fallbackImg.src = String(reader.result || '');
      };
      reader.onerror = () => reject(new Error('Could not read the selected image.'));
      reader.readAsDataURL(file);
    };
    img.src = objectUrl;
  });
}

/**
 * Compresses any chosen image on an offscreen canvas (maxWidth 850px, JPEG quality 0.80)
 * with a bright white backdrop for QR readability, stepping down slightly only if needed
 * so every picture stays safely under 150 KB and all 3 fit comfortably in localStorage.
 */
export async function compressPinnedImage(file: File): Promise<{ dataUrl: string; byteSize: number }> {
  const img = await loadImageElement(file);
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;

  if (!naturalW || !naturalH) {
    throw new Error('Selected file has invalid image dimensions.');
  }

  const MAX_BYTES = 148 * 1024;
  const widthSteps = [850, 720, 600];
  const qualitySteps = [0.8, 0.7, 0.58, 0.48];

  let bestDataUrl = '';
  let bestBytes = Infinity;

  for (const maxWidth of widthSteps) {
    const scale = naturalW > maxWidth ? maxWidth / naturalW : 1;
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported in this browser.');
    }

    // White background ensures transparent QR PNGs remain crisp and scannable
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const q of qualitySteps) {
      const candidate = canvas.toDataURL('image/jpeg', q);
      const bytes = estimateDataUrlBytes(candidate);
      if (bytes < bestBytes) {
        bestDataUrl = candidate;
        bestBytes = bytes;
      }
      if (bytes <= MAX_BYTES) {
        return { dataUrl: candidate, byteSize: bytes };
      }
    }
  }

  return { dataUrl: bestDataUrl, byteSize: bestBytes };
}
