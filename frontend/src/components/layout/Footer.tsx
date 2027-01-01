import { env } from '@/config/env';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <p>
          {env.appName} (v{env.appVersion}) — Interactive frontend prototype
        </p>
      </div>
    </footer>
  );
}
