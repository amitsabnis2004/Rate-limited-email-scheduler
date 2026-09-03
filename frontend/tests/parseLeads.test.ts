import { describe, it, expect } from 'vitest';
import { extractEmailsFromText } from '../src/lib/parseLeads';

describe('Lead Extraction & CSV Parser Utility', () => {
  it('should return empty array for empty input', () => {
    const result = extractEmailsFromText('');
    expect(result.validEmails).toEqual([]);
    expect(result.invalidCount).toBe(0);
  });

  it('should parse comma-separated and newline-separated emails', () => {
    const input = `lead1@example.com, lead2@domain.io\nlead3@reachinbox.ai`;
    const result = extractEmailsFromText(input);

    expect(result.validEmails).toEqual([
      'lead1@example.com',
      'lead2@domain.io',
      'lead3@reachinbox.ai',
    ]);
    expect(result.invalidCount).toBe(0);
    expect(result.totalParsed).toBe(3);
  });

  it('should deduplicate identical emails and normalize case', () => {
    const input = `Founder@Example.com\nfounder@example.com, FOUNDER@EXAMPLE.COM`;
    const result = extractEmailsFromText(input);

    expect(result.validEmails).toEqual(['founder@example.com']);
  });

  it('should identify and count invalid email tokens', () => {
    const input = `valid@mail.com, invalid-token, notanemail@, hello@valid.org`;
    const result = extractEmailsFromText(input);

    expect(result.validEmails).toEqual(['valid@mail.com', 'hello@valid.org']);
    expect(result.invalidCount).toBe(2);
  });
});
