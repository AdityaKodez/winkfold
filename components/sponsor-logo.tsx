import dynamic from "next/dynamic";

const OptimizedImage = dynamic(() => import("next/image"));

// Uploaded logos are served as is, so most pages never need the image optimizer's client code.
export default function SponsorLogo({ src, size, className }: { src: string; size: number; className: string }) {
  if (!src.startsWith("/api/")) {
    return <OptimizedImage src={src} alt="" width={size} height={size} className={className} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" className={className} style={{ color: "transparent" }} />
  );
}
