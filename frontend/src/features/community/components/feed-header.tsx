/**
 * The feed's title band: search and "Tạo bài viết", kept in view while the
 * posts scroll beneath it.
 */
import { Icon } from '../../../components/icon';
import { PageHeader } from '../../../components/page-header';
import './feed-header.css';

interface FeedHeaderProps {
  readonly search: string;
  readonly onSearch: (value: string) => void;
  readonly onCompose: () => void;
}

/** Renders the band. The page owns the search text and the composer. */
export function FeedHeader({ search, onSearch, onCompose }: FeedHeaderProps) {
  return (
    <div className="feed-header">
      <PageHeader
        className="feed-header__row"
        title="Bảng tin"
        search={
          <div className="feed-header__search">
            <Icon name="search" size={19} />
            <input
              id="feed-search-input"
              name="q"
              type="search"
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Tìm câu hỏi, chủ đề..."
              aria-label="Tìm kiếm bài viết"
            />
          </div>
        }
        actions={
          <button type="button" className="page-header__button" onClick={onCompose}>
            <Icon name="edit_square" size={18} />
            <span className="feed-header__label">Tạo bài viết</span>
          </button>
        }
      />
    </div>
  );
}
