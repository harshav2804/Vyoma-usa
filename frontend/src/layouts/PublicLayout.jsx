import Header from '../components/public/Header';
import Footer from '../components/public/Footer';

export default function PublicLayout({ children }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <Header />
      <main id="main">{children}</main>
      <Footer />
    </>
  );
}
