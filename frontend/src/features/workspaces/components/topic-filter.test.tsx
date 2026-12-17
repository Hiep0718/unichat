import { useState } from 'react';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TopicFilter } from './topic-filter';

const TECH = { group: 'TECHNICAL', groupLabel: 'Kỹ thuật và công nghệ', icon: 'code' };
const LIFE = { group: 'LIFE', groupLabel: 'Đời sống và nhân văn', icon: 'translate' };

const TOPICS = [
  { name: 'PROGRAMMING', label: 'Lập trình', count: 4, ...TECH },
  { name: 'DATABASE', label: 'Cơ sở dữ liệu', count: 1, ...TECH },
  { name: 'DATA_SCIENCE', label: 'Khoa học dữ liệu', count: 2, ...TECH },
  { name: 'LANGUAGES', label: 'Ngoại ngữ', count: 1, ...LIFE },
];

/** jsdom lays nothing out, so every chip is declared 100px wide here. */
function givenRowWidth(width: number) {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    { width: 100 } as DOMRect,
  );
}

/** jsdom does not scroll, and does not define this either. */
const scrollIntoView = vi.fn();
Element.prototype.scrollIntoView = scrollIntoView;

function Harness({ onChange }: { readonly onChange: (topic: string | null) => void }) {
  const [value, setValue] = useState<string | null>(null);
  const change = (topic: string | null) => {
    onChange(topic);
    setValue(topic);
  };
  return (
    <>
      <TopicFilter topics={TOPICS} value={value} onChange={change} />
      <button type="button">Bên ngoài</button>
    </>
  );
}

function setup() {
  const onChange = vi.fn();
  render(<Harness onChange={onChange} />);
  return { onChange, user: userEvent.setup() };
}

const row = () => screen.getByRole('group', { name: 'Lọc theo chủ đề' });
const panel = () => screen.queryByRole('group', { name: 'Chủ đề khác' });
const more = () => screen.getByRole('button', { name: /chủ đề khác/ });
const labelsOnRow = () =>
  Array.from(row().querySelectorAll('.topic-filter__label'), (label) => label.textContent);

afterEach(() => vi.restoreAllMocks());

describe('TopicFilter on a wide row', () => {
  beforeEach(() => givenRowWidth(1000));

  it('should show every topic and no button when they all fit', () => {
    setup();

    expect(labelsOnRow()).toEqual(TOPICS.map((topic) => topic.label));
    expect(screen.queryByRole('button', { name: /chủ đề khác/ })).not.toBeInTheDocument();
  });

  it('should clear the filter when the chosen topic is pressed again', async () => {
    const { onChange, user } = setup();

    await user.click(screen.getByRole('button', { name: /Cơ sở dữ liệu/ }));
    await user.click(screen.getByRole('button', { name: /Cơ sở dữ liệu/ }));

    expect(onChange.mock.calls).toEqual([['DATABASE'], [null]]);
    expect(screen.getByRole('button', { name: 'Tất cả' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('TopicFilter on a narrow row', () => {
  // Room for "Tất cả", one topic and the button.
  beforeEach(() => givenRowWidth(316));

  it('should keep to what fits and say how many topics are left', () => {
    setup();

    expect(labelsOnRow()).toEqual(['Lập trình']);
    expect(more()).toHaveTextContent('3 chủ đề khác');
    expect(panel()).not.toBeInTheDocument();
  });

  it('should open the remaining topics under their band headings', async () => {
    const { user } = setup();

    await user.click(more());

    const opened = within(screen.getByRole('group', { name: 'Chủ đề khác' }));
    expect(opened.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Kỹ thuật và công nghệ',
      'Đời sống và nhân văn',
    ]);
    expect(opened.queryByRole('button', { name: /Lập trình/ })).not.toBeInTheDocument();
    expect(more()).toHaveAttribute('aria-expanded', 'true');
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('should bring a topic chosen in the panel onto the row and close the panel', async () => {
    const { onChange, user } = setup();

    await user.click(more());
    await user.click(screen.getByRole('button', { name: /Ngoại ngữ/ }));

    expect(onChange).toHaveBeenCalledWith('LANGUAGES');
    expect(labelsOnRow()).toEqual(['Ngoại ngữ']);
    expect(panel()).not.toBeInTheDocument();
    expect(more()).toHaveFocus();
  });

  it('should not lose focus when clearing removes the chosen topic from the row', async () => {
    const { user } = setup();
    await user.click(more());
    await user.click(screen.getByRole('button', { name: /Ngoại ngữ/ }));

    await user.click(screen.getByRole('button', { name: /Ngoại ngữ/ }));

    expect(labelsOnRow()).toEqual(['Lập trình']);
    expect(screen.getByRole('button', { name: 'Tất cả' })).toHaveFocus();
  });

  it('should close on Escape and return focus to the button', async () => {
    const { user } = setup();
    await user.click(more());
    await user.tab();
    expect(more()).not.toHaveFocus();

    await user.keyboard('{Escape}');

    expect(panel()).not.toBeInTheDocument();
    expect(more()).toHaveFocus();
  });

  it('should close when the press lands on something that takes no focus', async () => {
    const { user } = setup();
    await user.click(more());

    await user.click(document.body);

    expect(panel()).not.toBeInTheDocument();
  });

  it('should close when Tab leaves the panel, letting focus go on', async () => {
    const { user } = setup();
    await user.click(more());

    await user.tab();
    await user.tab();
    await user.tab();
    expect(panel()).toBeInTheDocument();
    await user.tab();

    expect(panel()).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bên ngoài' })).toHaveFocus();
  });
});
