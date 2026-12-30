import { memo, useEffect } from 'react';
import Header from '../components/public/Header';
import Footer from '../components/public/Footer';
import { startCalmMotion } from '../utils/calmMotion';

const MemoFooter = memo(Footer);

export default function PublicLayout({ activePath, children }) {
  useEffect(() => startCalmMotion(), []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <Header activePath={activePath} />
      <main id="main">{children}</main>
      <MemoFooter />
    </>
  );
}
