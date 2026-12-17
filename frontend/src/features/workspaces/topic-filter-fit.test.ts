import { describe, expect, it } from 'vitest';

import { topicsOnRow } from './topic-filter-fit';

// Five topics of 100px beside a 50px "Tất cả" and an 80px button, 10px apart.
const ALL_FIT = 50 + 5 * 110;

function row(available: number, chips: readonly number[] = [100, 100, 100, 100, 100]) {
  return { available, lead: 50, more: 80, chips, gap: 10 };
}

describe('topicsOnRow', () => {
  it('should show every topic when they all fit, without reserving the button', () => {
    expect(topicsOnRow(row(ALL_FIT), -1)).toEqual([0, 1, 2, 3, 4]);
  });

  it('should leave room for the button as soon as one topic does not fit', () => {
    expect(topicsOnRow(row(ALL_FIT - 1), -1)).toEqual([0, 1, 2, 3]);
    expect(topicsOnRow(row(50 + 90 + 440), -1)).toEqual([0, 1, 2, 3]);
    expect(topicsOnRow(row(50 + 90 + 439), -1)).toEqual([0, 1, 2]);
  });

  it('should not move anything when the chosen topic is already on the row', () => {
    expect(topicsOnRow(row(50 + 90 + 220), 1)).toEqual([0, 1]);
  });

  it('should put a chosen topic that does not fit last, in place of the others', () => {
    expect(topicsOnRow(row(50 + 90 + 220), 4)).toEqual([0, 4]);
  });

  it('should give up as many topics as a wide chosen one needs', () => {
    expect(topicsOnRow(row(50 + 90 + 330, [100, 100, 100, 100, 210]), 4)).toEqual([0, 4]);
  });

  it('should keep the chosen topic even where nothing fits', () => {
    expect(topicsOnRow(row(120), 3)).toEqual([3]);
  });

  it('should leave every topic to the button on a row too narrow for any', () => {
    expect(topicsOnRow(row(120), -1)).toEqual([]);
  });
});
