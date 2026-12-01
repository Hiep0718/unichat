/**
 * The pieces the topic filter is drawn from.
 */
import { useEffect, useRef } from 'react';

import { Icon } from '../../../components/icon';
import { toTopicBands } from '../workspace-topics';

import type { DiscoverableTopic } from '../workspace-topics';

interface ChipProps {
  readonly pressed: boolean;
  readonly onPress: () => void;
  readonly children: React.ReactNode;
}

/** A toggle on the row. */
export function Chip({ pressed, onPress, children }: ChipProps) {
  return (
    <button
      type="button"
      className={`topic-filter__chip ${pressed ? 'topic-filter__chip--active' : ''}`}
      aria-pressed={pressed}
      onClick={onPress}
    >
      {children}
    </button>
  );
}

/** A topic's icon, name and how many groups it leads to. */
export function TopicFace({ topic }: { readonly topic: DiscoverableTopic }) {
  return (
    <>
      <Icon name={topic.icon} size={15} />
      <span className="topic-filter__label">{topic.label}</span>
      <span className="topic-filter__count">{topic.count}</span>
    </>
  );
}

/** What the button that opens the panel reads; only "+N" on the narrowest phones. */
export function MoreFace({ count }: { readonly count: number }) {
  return (
    <>
      <span className="topic-filter__more-count">
        {count}
        <span className="topic-filter__more-words"> chủ đề khác</span>
      </span>
      <Icon name="expand_more" size={18} className="topic-filter__chevron" />
    </>
  );
}

interface TopicGhostProps {
  readonly topics: readonly DiscoverableTopic[];
  readonly ghostRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Every chip drawn once, unseen, so its width is known before it is placed.
 * Spans rather than buttons: nothing here can be reached by keyboard.
 */
export function TopicGhost({ topics, ghostRef }: TopicGhostProps) {
  return (
    <div className="topic-filter__ghost" aria-hidden="true">
      <div className="topic-filter__ghost-row" ref={ghostRef}>
        <span className="topic-filter__chip">Tất cả</span>
        {topics.map((topic) => (
          <span key={topic.name} className="topic-filter__chip">
            <TopicFace topic={topic} />
          </span>
        ))}
        {/* Every topic hidden is the widest the button can get. */}
        <span className="topic-filter__more">
          <MoreFace count={topics.length} />
        </span>
      </div>
    </div>
  );
}

interface TopicPanelProps {
  readonly id: string;
  readonly topics: readonly DiscoverableTopic[];
  readonly onPick: (name: string) => void;
}

/**
 * The topics that did not fit on the row, under their band headings.
 *
 * On a phone the row can sit near the foot of the screen, so the panel brings
 * itself into view; where it already is, nothing moves.
 */
export function TopicPanel({ id, topics, onPick }: TopicPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => panelRef.current?.scrollIntoView({ block: 'nearest' }), []);

  return (
    <div
      ref={panelRef}
      id={id}
      className="topic-filter__panel"
      role="group"
      aria-label="Chủ đề khác"
    >
      {toTopicBands(topics).map((band) => (
        <section key={band.group} className="topic-filter__band">
          <h4 className="topic-filter__band-title">{band.groupLabel}</h4>
          <div className="topic-filter__options">
            {band.topics.map((topic) => (
              <button
                key={topic.name}
                type="button"
                className="topic-filter__option"
                onClick={() => onPick(topic.name)}
              >
                <TopicFace topic={topic} />
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
