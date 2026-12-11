// The supplied Vyoma logo, unaltered apart from resizing (aspect ratio 1552:754).
export default function Logo({ className = '', width = 160, transparent = false }) {
  const height = Math.round((width * 754) / 1552);
  return (
    <picture className={`logo ${className}`.trim()}>
      <source
        type="image/webp"
        srcSet={
          transparent
            ? '/assets/images/vyoma-logo-320-transparent.webp 320w, /assets/images/vyoma-logo-640-transparent.webp 640w'
            : '/assets/images/vyoma-logo-320.webp 320w, /assets/images/vyoma-logo-640.webp 640w'
        }
        sizes={`${width}px`}
      />
      <img
        src={transparent ? '/assets/images/vyoma-logo-320-transparent.png' : '/assets/images/vyoma-logo-320.png'}
        srcSet={
          transparent
            ? '/assets/images/vyoma-logo-320-transparent.png 320w, /assets/images/vyoma-logo-640-transparent.png 640w'
            : '/assets/images/vyoma-logo-320.png 320w, /assets/images/vyoma-logo-640.png 640w'
        }
        sizes={`${width}px`}
        width={width}
        height={height}
        decoding="async"
        alt="Vyoma — Saṃskṛtam, Saṃskṛtiḥ, Saṃskāraḥ"
      />
    </picture>
  );
}
