/**
 * Measures the topic row and keeps the list of chips that fit on it current.
 */
import { useLayoutEffect, useMemo, useState } from 'react';

import { topicsOnRow } from './topic-filter-fit';

import type { ChipMeasures } from './topic-filter-fit';
import type { DiscoverableTopic } from './workspace-topics';

/** Matches the row's CSS gap. */
const GAP = 8;

/** Reads the widths off the hidden copy: "Tất cả", every topic, then the button. */
function measure(row: HTMLElement, ghost: HTMLElement): ChipMeasures {
  const widths = Array.from(ghost.children, (chip) => chip.getBoundingClientRect().width);
  return {
    available: row.clientWidth,
    lead: widths[0] ?? 0,
    more: widths[widths.length - 1] ?? 0,
    chips: widths.slice(1, -1),
    gap: GAP,
  };
}

function sameMeasures(a: ChipMeasures | null, b: ChipMeasures): boolean {
  return a !== null && JSON.stringify(a) === JSON.stringify(b);
}

/** Watches the row and its hidden copy, whose chips change width when fonts load. */
function useChipMeasures(
  rowRef: React.RefObject<HTMLDivElement | null>,
  ghostRef: React.RefObject<HTMLDivElement | null>,
  topics: readonly DiscoverableTopic[],
): ChipMeasures | null {
  const [measures, setMeasures] = useState<ChipMeasures | null>(null);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const ghost = ghostRef.current;
    if (!row || !ghost) return undefined;
    const update = () => {
      const next = measure(row, ghost);
      setMeasures((previous) => (sameMeasures(previous, next) ? previous : next));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(row);
    observer.observe(ghost);
    return () => observer.disconnect();
  }, [rowRef, ghostRef, topics]);

  return measures;
}

/** The topics split between the row and the panel, in the order each draws them. */
interface TopicRow {
  readonly shown: readonly DiscoverableTopic[];
  readonly hidden: readonly DiscoverableTopic[];
}

/**
 * Splits the topics into those on the row and those behind the button.
 *
 * @param rowRef the visible row
 * @param ghostRef the hidden copy holding every chip and the button
 * @param topics every topic on offer, in display order
 * @param selected name of the chosen topic, or null for every topic
 */
export function useTopicRow(
  rowRef: React.RefObject<HTMLDivElement | null>,
  ghostRef: React.RefObject<HTMLDivElement | null>,
  topics: readonly DiscoverableTopic[],
  selected: string | null,
): TopicRow {
  const measures = useChipMeasures(rowRef, ghostRef, topics);

  return useMemo(() => {
    // Until this list has been laid out and measured there is nothing to
    // decide with.
    if (!measures?.available || measures.chips.length !== topics.length) {
      return { shown: topics, hidden: [] };
    }
    const selectedIndex = topics.findIndex((topic) => topic.name === selected);
    const onRow = topicsOnRow(measures, selectedIndex);
    return {
      shown: onRow.flatMap((index) => topics[index] ?? []),
      hidden: topics.filter((_, index) => !onRow.includes(index)),
    };
  }, [measures, topics, selected]);
}
