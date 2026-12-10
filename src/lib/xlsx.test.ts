import { describe, expect, it } from 'vitest';
import { buildXlsx } from './xlsx';

describe('xlsx writer', () => {
  it('produces a zip with one worksheet per sheet', () => {
    const bytes = buildXlsx([
      { name: 'Pickers', rows: [['Name', 'Cartons'], ['Priya S.', 236], ['A & B <x>', 1.5]] },
      { name: 'Zones', rows: [['Zone'], ['Freezer']] },
    ]);
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('xl/worksheets/sheet2.xml');
    expect(text).toContain('<v>236</v>');
    expect(text).toContain('A &amp; B &lt;x&gt;');
    expect(text).toContain('<sheet name="Zones"');
  });
});
