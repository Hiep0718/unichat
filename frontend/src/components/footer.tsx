import { Link } from 'react-router-dom';

import { Icon } from './icon';

import './footer.css';

/** Các liên kết chân trang trỏ tới đúng các mục thật và màn xác thực. */
const ANCHOR_LINKS = [
  { href: '#features', label: 'Tính năng' },
  { href: '#how-it-works', label: 'Cách hoạt động' },
] as const;

/** Chân trang của các trang công khai. */
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <p className="site-footer__logo">
          <Icon name="school" filled size={16} />
          UniChat
        </p>

        <nav className="site-footer__links" aria-label="Liên kết chân trang">
          {ANCHOR_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="site-footer__link">
              {link.label}
            </a>
          ))}
          <Link to="/login" className="site-footer__link">Đăng nhập</Link>
          <Link to="/register" className="site-footer__link">Đăng ký</Link>
        </nav>

        {/* Năm lấy từ đồng hồ, không viết cứng: dòng này đang ghi 2024 trong
            khi đã sang 2026, và một bản quyền lạc hai năm thì tự nó nói trang
            này lâu rồi không ai ngó tới. */}
        <p className="site-footer__copyright">
          © {new Date().getFullYear()} UniChat
        </p>
      </div>
    </footer>
  );
}
