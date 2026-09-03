import Papa from 'papaparse';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export interface ParseResult {
  validEmails: string[];
  invalidCount: number;
  totalParsed: number;
}

export function extractEmailsFromText(rawText: string): ParseResult {
  if (!rawText || !rawText.trim()) {
    return { validEmails: [], invalidCount: 0, totalParsed: 0 };
  }

  // Parse CSV / TSV or newline-delimited lines
  const parsed = Papa.parse<string[]>(rawText, {
    skipEmptyLines: true,
  });

  const uniqueEmails = new Set<string>();
  let totalCandidates = 0;
  let invalidCount = 0;

  // Flatten parsed rows and tokens
  const tokens: string[] = [];

  if (parsed.data && parsed.data.length > 0) {
    for (const row of parsed.data) {
      if (Array.isArray(row)) {
        for (const cell of row) {
          if (typeof cell === 'string') {
            // Further split on commas or whitespace within cell
            const subTokens = cell.split(/[\s,]+/);
            tokens.push(...subTokens);
          }
        }
      }
    }
  } else {
    // Fallback: split on whitespace and commas
    tokens.push(...rawText.split(/[\s,]+/));
  }

  for (const token of tokens) {
    const trimmed = token.trim().toLowerCase().replace(/[<>()[\]]/g, '');
    if (!trimmed) continue;

    totalCandidates++;

    if (EMAIL_REGEX.test(trimmed)) {
      uniqueEmails.add(trimmed);
    } else {
      invalidCount++;
    }
  }

  return {
    validEmails: Array.from(uniqueEmails),
    invalidCount,
    totalParsed: totalCandidates,
  };
}

export async function parseLeadsFile(file: File): Promise<string[]> {
  const text = await file.text();
  const res = extractEmailsFromText(text);
  return res.validEmails;
}
