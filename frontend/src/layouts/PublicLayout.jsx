import { memo } from 'react';
import Header from '../components/public/Header';
import Footer from '../components/public/Footer';

const MemoFooter = memo(Footer);

export default function PublicLayout({ activePath, children }) {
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
