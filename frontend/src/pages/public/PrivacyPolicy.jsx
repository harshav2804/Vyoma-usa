import Icon from '../../components/common/Icon';
import { ScrollProgressBar } from '../../components/common/MotionBits';
import { useSiteContent } from '../../context/SiteContentContext';

const SECTIONS = [
  {
    num: '01',
    title: 'Our Commitment to Your Privacy',
    body: [
      'Vyoma Sanskrit E-Learning Inc. ("Vyoma USA", "we", "our", or "us") is a U.S. IRS-recognized 501(c)(3) non-profit, non-religious, and non-political public charity (Federal EIN: 84-2818659). We are committed to protecting the privacy, dignity, and personal data of every learner, donor, volunteer, and visitor who interacts with vyomausa.org.',
      'We never sell, rent, lease, or trade your personal information, email address, or donor history to third-party marketers, data brokers, or advertisers.',
    ],
  },
  {
    num: '02',
    title: 'Information We Collect',
    items: [
      {
        label: 'Online Donations (PayPal & Debit / Credit Card)',
        text: 'When you make a contribution on our Donate page, we collect your full name, email address, optional contact number, mailing address, donation amount, and optional dedication note solely to record your gift and issue your official IRS 501(c)(3) PDF tax receipt.',
      },
      {
        label: 'Zelle Zero-Fee Receipt Verification',
        text: 'If you request an official 501(c)(3) receipt for a Zelle bank transfer, we collect your name, email, phone number, mailing address, transfer date, amount, Zelle confirmation/reference number, sender bank/account name, and uploaded transfer screenshot/PDF strictly to match the deposit against our bank statement before issuing your receipt.',
      },
      {
        label: 'Employer Matching Donations',
        text: 'When submitting a corporate matching claim, we collect donor details, employer name, donation amount, donation proof, and your employer HR/matching contact email so we can verify and confirm the matching contribution with your company.',
      },
      {
        label: 'Join Us, Volunteer, Membership & Contact Forms',
        text: 'Information you voluntarily submit (such as name, email, phone number, and message) is used exclusively to respond to your request, coordinate community programs, or register your free ($0.00) community membership.',
      },
      {
        label: 'Operational Security & Basic Analytics',
        text: 'We record lightweight, privacy-respecting page visit counts and security/rate-limiting logs (such as IP-based spam protection) to keep our platform fast, reliable, and safe from automated abuse.',
      },
    ],
  },
  {
    num: '03',
    title: 'Payment Security & PCI-DSS Compliance',
    body: [
      'All online card and PayPal contributions are processed directly by PayPal using PCI-DSS Level 1 encrypted payment fields and secure checkout flows.',
      'Vyoma USA never sees, accesses, or stores your credit card number, debit card number, CVV security code, or banking credentials on our servers or database. We only store non-sensitive transaction confirmation references (such as PayPal Order/Capture IDs) needed for accounting and IRS tax receipts.',
    ],
  },
  {
    num: '04',
    title: 'How We Use & Safeguard Your Data',
    items: [
      {
        label: 'Official 501(c)(3) Tax Receipts & Emails',
        text: 'We use your contact details to automatically generate and email single-page 501(c)(3) PDF donation receipts and respond to Zelle or Employer Matching verification requests.',
      },
      {
        label: 'Strict Administrative Access Controls',
        text: 'Donor records, receipts, and inbox submissions are stored in encrypted cloud databases and protected behind hardened administrative authentication, strict session timeouts, and multi-factor OTP verification alerts.',
      },
      {
        label: 'Encrypted Transport',
        text: 'All communication between your browser and Vyoma USA is encrypted in transit over HTTPS/TLS with strict security headers.',
      },
    ],
  },
  {
    num: '05',
    title: 'Third-Party Services & External Portals',
    body: [
      'To deliver free Sanskrit education and secure giving, Vyoma USA integrates with trusted third-party services:',
    ],
    items: [
      {
        label: 'PayPal',
        text: 'Processes online PayPal, Debit/Credit Card, and Monthly/Yearly recurring donations under PayPal’s own Privacy Statement and PCI-DSS security standards.',
      },
      {
        label: 'Sanskritfromhome / Edmingle LMS',
        text: 'Powers our live catalog of free online Sanskrit courses. When you click through to enroll in a course on sanskritfromhome.org, that portal’s privacy terms apply.',
      },
      {
        label: 'Cloud Infrastructure & Email Delivery',
        text: 'We use secure cloud hosting, MongoDB Atlas, AWS S3 media storage, and encrypted SMTP email services solely to operate vyomausa.org and deliver your requested receipts.',
      },
    ],
  },
  {
    num: '06',
    title: 'Cookies & Browser Storage',
    body: [
      'Vyoma USA uses minimal functional browser storage (such as temporary session state during donation checkout or accessibility preferences). We do not run third-party advertising trackers, retargeting pixels, or cross-site ad networks on vyomausa.org.',
    ],
  },
  {
    num: '07',
    title: 'Children’s Privacy',
    body: [
      'Our youth Sanskrit workshops, summer camps, and family learning programs are designed for families. We do not knowingly collect personal information directly from children under 13 without verifiable parent or guardian consent. Parents or guardians may contact us anytime to review or remove information.',
    ],
  },
  {
    num: '08',
    title: 'Your Privacy Rights & Data Retention',
    body: [
      'We retain donation and tax-receipt records as required by U.S. IRS non-profit recordkeeping regulations. For all other personal data, you may request access, correction, or deletion at any time by contacting us directly.',
    ],
  },
];

export default function PrivacyPolicy() {
  const { content } = useSiteContent();
  const ORG = content.org;

  return (
    <div
      style={{
        background: '#FFFFFF',
        color: '#16324f',
        minHeight: '70vh',
      }}
    >
      <ScrollProgressBar />

      {/* Clean Executive Royal Blue Hero */}
      <section
        style={{
          background: 'linear-gradient(180deg, #E8F3FC 0%, #F5FAFF 65%, #FFFFFF 100%)',
          borderBottom: '1px solid rgba(7, 86, 166, 0.1)',
          padding: 'clamp(1.75rem, 4vw, 3.25rem) 0 clamp(2rem, 4vw, 3rem)',
        }}
      >
        <div className="container" style={{ maxWidth: '880px' }}>
          <nav
            aria-label="Breadcrumb"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontSize: '0.84rem',
              fontWeight: 700,
              color: '#2389D1',
              marginBottom: '0.9rem',
            }}
          >
            <a href="/" style={{ color: '#0756A6', textDecoration: 'none' }}>
              Home
            </a>
            <span aria-hidden="true">/</span>
            <span>Privacy Policy</span>
          </nav>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.32rem 0.85rem',
              borderRadius: '999px',
              background: '#FFFFFF',
              border: '1px solid rgba(7, 86, 166, 0.18)',
              color: '#0756A6',
              fontSize: '0.78rem',
              fontWeight: 700,
              marginBottom: '0.85rem',
              marginLeft: '0.75rem',
            }}
          >
            <Icon name="shield" size={14} />
            <span>501(c)(3) Public Charity · EIN {ORG.ein}</span>
          </div>

          <h1
            style={{
              margin: '0 0 0.65rem',
              fontSize: 'clamp(1.9rem, 4vw, 2.75rem)',
              lineHeight: 1.15,
              color: '#0756A6',
            }}
          >
            Privacy Policy
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '1rem',
              lineHeight: 1.65,
              color: '#355474',
              maxWidth: '66ch',
            }}
          >
            How {ORG.legalName} collects, uses, and protects your information across{' '}
            <strong>vyomausa.org</strong>, online donations, 501(c)(3) tax receipts, and community programs.
          </p>
          <p
            style={{
              margin: '0.85rem 0 0',
              fontSize: '0.82rem',
              fontWeight: 700,
              color: '#4f6f92',
            }}
          >
            Effective Date: January 2026 · Last Updated: December 2026
          </p>
        </div>
      </section>

      {/* Policy Sections */}
      <section style={{ padding: 'clamp(2rem, 4vw, 3.25rem) 0 clamp(3rem, 5vw, 4.5rem)' }}>
        <div
          className="container"
          style={{
            maxWidth: '880px',
            display: 'grid',
            gap: '1.25rem',
          }}
        >
          {SECTIONS.map((sec) => (
            <article
              key={sec.num}
              style={{
                padding: 'clamp(1.15rem, 2.5vw, 1.65rem)',
                borderRadius: '18px',
                background: '#FFFFFF',
                border: '1px solid rgba(7, 86, 166, 0.14)',
                boxShadow: '0 14px 32px -26px rgba(7, 86, 166, 0.25)',
                display: 'grid',
                gap: '0.7rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span
                  style={{
                    display: 'inline-grid',
                    placeItems: 'center',
                    width: '30px',
                    height: '30px',
                    borderRadius: '999px',
                    background: '#E8F3FC',
                    color: '#0756A6',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {sec.num}
                </span>
                <h2
                  style={{
                    margin: 0,
                    fontSize: 'clamp(1.1rem, 2.2vw, 1.32rem)',
                    color: '#0756A6',
                    lineHeight: 1.25,
                  }}
                >
                  {sec.title}
                </h2>
              </div>

              {sec.body &&
                sec.body.map((para, idx) => (
                  <p
                    key={idx}
                    style={{
                      margin: 0,
                      fontSize: '0.94rem',
                      lineHeight: 1.68,
                      color: '#234263',
                    }}
                  >
                    {para}
                  </p>
                ))}

              {sec.items && (
                <ul
                  style={{
                    margin: '0.15rem 0 0',
                    padding: 0,
                    listStyle: 'none',
                    display: 'grid',
                    gap: '0.65rem',
                  }}
                >
                  {sec.items.map((item) => (
                    <li
                      key={item.label}
                      style={{
                        padding: '0.75rem 0.9rem',
                        borderRadius: '12px',
                        background: '#F5FAFF',
                        border: '1px solid rgba(7, 86, 166, 0.1)',
                        fontSize: '0.9rem',
                        lineHeight: 1.6,
                        color: '#234263',
                      }}
                    >
                      <strong style={{ color: '#0756A6', display: 'block', marginBottom: '0.2rem' }}>
                        {item.label}
                      </strong>
                      {item.text}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}

          {/* Contact & Privacy Requests Card */}
          <div
            style={{
              padding: 'clamp(1.25rem, 3vw, 1.85rem)',
              borderRadius: '20px',
              background: 'linear-gradient(135deg, #0756A6 0%, #0d4b8e 55%, #2389D1 100%)',
              color: '#FFFFFF',
              display: 'grid',
              gap: '0.75rem',
            }}
          >
            <h2 style={{ margin: 0, fontSize: 'clamp(1.2rem, 2.5vw, 1.45rem)', color: '#FFFFFF' }}>
              Questions or Privacy Requests?
            </h2>
            <p style={{ margin: 0, fontSize: '0.93rem', lineHeight: 1.6, color: '#E8F3FC' }}>
              To request a copy, correction, or removal of your personal information, or for any questions about our
              501(c)(3) donation records, please contact our team directly:
            </p>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.65rem 1.25rem',
                fontSize: '0.9rem',
                fontWeight: 700,
                color: '#FFFFFF',
              }}
            >
              <a
                href={`mailto:${ORG.email}`}
                style={{
                  color: '#FFFFFF',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <Icon name="mail" size={15} />
                <span>{ORG.email}</span>
              </a>
              <a
                href={ORG.phoneHref}
                style={{
                  color: '#FFFFFF',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <Icon name="phone" size={15} />
                <span>{ORG.phoneDisplay}</span>
              </a>
            </div>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', color: '#DCEEFB' }}>
              {ORG.legalName} · {ORG.addressLines?.[0]} {ORG.addressLines?.[1]} · Federal EIN: {ORG.ein}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

