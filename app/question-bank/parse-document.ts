import path from 'path';

export const SUPPORTED_EXTENSIONS = ['.md', '.markdown', '.txt', '.pdf'];

export function fileExtension(name: string): string {
  return path.extname(name).toLowerCase();
}

/**
 * Extract plain text from an uploaded file. The PDF path mirrors elpis-rag's parser
 * (same library, same line joining, same character fixes) so that a sentence quoted
 * from this text also appears verbatim in the chunks elpis-rag retrieves.
 */
export async function parseDocument(buffer: Buffer, extension: string): Promise<string> {
  const ext = extension.toLowerCase();
  if (ext === '.pdf') {
    return parsePdf(buffer);
  }
  if (SUPPORTED_EXTENSIONS.includes(ext)) {
    return buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
  }
  throw new Error(`Unsupported format: ${ext}`);
}

/**
 * Some CJK fonts in PDFs (common in Chrome / macOS exports) map characters such as 页、门、长
 * to look-alike radical code points, which never match the real characters. Map them back.
 */
const CJK_RADICAL_TO_IDEOGRAPH: Record<string, string> = {
  '\u2EC1': '虎', '\u2EC4': '西', '\u2EC5': '见', '\u2EC6': '角', '\u2EC9': '贝', '\u2ECB': '车',
  '\u2ED3': '长', '\u2ED4': '门', '\u2ED8': '青', '\u2ED9': '韦', '\u2EDA': '页', '\u2EDB': '风',
  '\u2EDC': '飞', '\u2EDD': '食', '\u2EE2': '马', '\u2EE3': '骨', '\u2EE4': '鬼', '\u2EE5': '鱼',
  '\u2EE6': '鸟', '\u2EE7': '卤', '\u2EE8': '麦', '\u2EE9': '黄', '\u2EEA': '黾', '\u2EEC': '齐',
  '\u2EEE': '齿', '\u2EF0': '龙',
};

export function normalizePdfText(text: string): string {
  return text
    .replace(/[\u2F00-\u2FD5\u2E9F\u2EF3]/g, (char) => char.normalize('NFKC'))
    .replace(/[\u2E80-\u2EF2]/g, (char) => CJK_RADICAL_TO_IDEOGRAPH[char] ?? char);
}

interface PdfTextItem {
  str: string;
  transform: number[];
  width?: number;
}

interface PdfPageData {
  pageIndex?: number;
  getTextContent(options: Record<string, boolean>): Promise<{ items: PdfTextItem[] }>;
}

/** Items whose baselines differ by no more than this (PDF units) are on the same line. */
const SAME_LINE_TOLERANCE = 3;
/** A horizontal gap wider than this between two items on a line becomes a space. */
const CELL_GAP = 6;

async function parsePdf(buffer: Buffer): Promise<string> {
  const pdfParse = (await import('pdf-parse')).default;
  const pageTexts: string[] = [];

  await pdfParse(buffer, {
    pagerender: async (pageData: PdfPageData) => {
      const content = await pageData.getTextContent({
        normalizeWhitespace: false,
        disableCombineTextItems: false,
      });
      let lastY: number | undefined;
      let lastEndX = 0;
      let text = '';
      for (const item of content.items) {
        const x = item.transform[4]!;
        const y = item.transform[5]!;
        if (lastY === undefined) {
          text += item.str;
        } else if (Math.abs(y - lastY) <= SAME_LINE_TOLERANCE) {
          text += x - lastEndX > CELL_GAP ? ` ${item.str}` : item.str;
        } else {
          text += `\n${item.str}`;
        }
        lastY = y;
        lastEndX = x + (item.width ?? 0);
      }
      const index = typeof pageData.pageIndex === 'number' ? pageData.pageIndex : pageTexts.length;
      pageTexts[index] = normalizePdfText(text).replace(/\r\n/g, '\n').trim();
      return text;
    },
  });

  return pageTexts.filter(Boolean).join('\n\n');
}
