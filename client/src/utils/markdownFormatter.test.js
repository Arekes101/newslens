import { expect, it } from 'vitest';
import { formatMarkdown } from './markdownFormatter';

it('escapes HTML in the answer of the model', () => {
  const html = formatMarkdown('<img src=x onerror=alert(1)> **bold**');
  expect(html).not.toContain('<img');
  expect(html).toContain('<strong>bold</strong>');
});

it('turns lines that start with a star into a list', () => {
  expect(formatMarkdown('* one\n* two')).toBe('<ul><li>one</li><li>two</li></ul>');
});

it('reads answers that arrive as JSON', () => {
  expect(formatMarkdown('{"keypoints": ["one"]}')).toBe('<ul><li>one</li></ul>');
});
