/**
 * Search box and layout switch above the Khám phá results, on one row.
 */
import { Icon } from '../../../components/icon';

/** How the results are laid out. */
export type ExploreViewMode = 'GRID' | 'LIST';

const VIEW_MODES = [
  { value: 'GRID', icon: 'grid_view', label: 'Xem dạng lưới' },
  { value: 'LIST', icon: 'view_list', label: 'Xem dạng danh sách' },
] as const;

interface ExploreToolbarProps {
  readonly search: string;
  readonly onSearchChange: (search: string) => void;
  readonly viewMode: ExploreViewMode;
  readonly onViewModeChange: (mode: ExploreViewMode) => void;
}

/** Renders the search box and the grid/list switch. */
export function ExploreToolbar({
  search,
  onSearchChange,
  viewMode,
  onViewModeChange,
}: ExploreToolbarProps) {
  return (
    <div className="explore-toolbar">
      <div className="workspace-search">
        <Icon name="search" size={20} className="workspace-search__icon" />
        <input
          className="workspace-search__input"
          type="text"
          aria-label="Tìm kiếm Workspace công khai"
          placeholder="Tìm kiếm Workspace công khai..."
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      <div className="workspace-view-toggle">
        {VIEW_MODES.map((mode) => (
          <button
            key={mode.value}
            className={`view-toggle-btn ${viewMode === mode.value ? 'view-toggle-btn--active' : ''}`}
            type="button"
            aria-label={mode.label}
            aria-pressed={viewMode === mode.value}
            onClick={() => onViewModeChange(mode.value)}
          >
            <Icon name={mode.icon} size={18} />
          </button>
        ))}
      </div>
    </div>
  );
}
