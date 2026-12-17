/**
 * Which topic chips fit on the one row the Khám phá filter is allowed.
 *
 * Kept apart from the component because it is arithmetic: the widths are
 * measured in the browser, the decision is not.
 */

/** Widths in pixels, as drawn. */
export interface ChipMeasures {
  /** The row itself. */
  readonly available: number;
  /** The "Tất cả" chip, which is always shown. */
  readonly lead: number;
  /** The "N chủ đề khác" button, shown only when something is left over. */
  readonly more: number;
  /** One entry per topic, in display order. */
  readonly chips: readonly number[];
  readonly gap: number;
}

/** How many of the given chips fit, taking them in order. */
function countThatFit(chips: readonly number[], gap: number, room: number): number {
  let used = 0;
  const overflow = chips.findIndex((width) => {
    used += gap + width;
    return used > room;
  });
  return overflow === -1 ? chips.length : overflow;
}

/**
 * Picks the topics to draw on the row, by index.
 *
 * The chosen topic is always among them, after the others, even where nothing
 * else fits: a filter that is on must be visible, and pressing it is how it
 * is turned off.
 *
 * @param measures widths of the row and of everything that may go on it
 * @param selected index of the chosen topic, or -1 for "Tất cả"
 * @returns indexes in the order they are drawn
 */
export function topicsOnRow(measures: ChipMeasures, selected: number): readonly number[] {
  const { available, lead, more, chips, gap } = measures;
  const everyIndex = chips.map((_, index) => index);
  if (countThatFit(chips, gap, available - lead) === chips.length) return everyIndex;

  const room = available - lead - gap - more;
  const fitting = countThatFit(chips, gap, room);
  if (selected < fitting) return everyIndex.slice(0, fitting);

  const roomBesideSelected = room - gap - (chips[selected] ?? 0);
  return [...everyIndex.slice(0, countThatFit(chips, gap, roomBesideSelected)), selected];
}
