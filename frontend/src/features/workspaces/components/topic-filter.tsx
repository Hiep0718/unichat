/**
 * The topic filter on Khám phá: one row, whatever the number of topics.
 *
 * Nineteen chips wrapped over three rows and pushed the groups themselves off
 * the first screen. The row now holds as many as fit; the rest open in a panel
 * under it, banded the way the topic picker bands them. The row stays chips
 * rather than becoming a select, so some of what exists is always in view.
 */
import { useCallback, useId, useRef, useState } from 'react';

import { useTopicRow } from '../use-topic-row';
import { Chip, MoreFace, TopicFace, TopicGhost, TopicPanel } from './topic-filter-parts';
import { useDismiss } from './use-dismiss';

import type { DiscoverableTopic } from '../workspace-topics';

import './topic-filter.css';

interface TopicFilterProps {
  readonly topics: readonly DiscoverableTopic[];
  /** The chosen topic's name, or null for every topic. */
  readonly value: string | null;
  readonly onChange: (topic: string | null) => void;
}

/** Renders the row of chips and, while open, the panel with the rest. */
export function TopicFilter({ topics, value, onChange }: TopicFilterProps) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { shown, hidden } = useTopicRow(rowRef, ghostRef, topics, value);

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) moreRef.current?.focus();
  }, []);
  useDismiss(open, rootRef, close);

  // Pressing the active chip clears the filter, so there is always a way back
  // without hunting for "Tất cả". Focus goes there, because a chip that is on
  // the row only for being chosen leaves it when cleared.
  const toggle = (name: string) => {
    if (value !== name) {
      onChange(name);
      return;
    }
    onChange(null);
    rowRef.current?.querySelector('button')?.focus();
  };

  const pickFromPanel = (name: string) => {
    onChange(name);
    close(true);
  };

  return (
    <div className="topic-filter" ref={rootRef}>
      <div className="topic-filter__row" ref={rowRef} role="group" aria-label="Lọc theo chủ đề">
        <Chip pressed={value === null} onPress={() => onChange(null)}>
          Tất cả
        </Chip>
        {shown.map((topic) => (
          <Chip
            key={topic.name}
            pressed={value === topic.name}
            onPress={() => toggle(topic.name)}
          >
            <TopicFace topic={topic} />
          </Chip>
        ))}
        {hidden.length > 0 && (
          <button
            ref={moreRef}
            type="button"
            className="topic-filter__more"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={() => setOpen((current) => !current)}
          >
            <MoreFace count={hidden.length} />
          </button>
        )}
      </div>
      <TopicGhost topics={topics} ghostRef={ghostRef} />
      {open && hidden.length > 0 && (
        <TopicPanel id={panelId} topics={hidden} onPick={pickFromPanel} />
      )}
    </div>
  );
}
