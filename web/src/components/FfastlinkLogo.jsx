export default function FfastlinkLogo({ size = 28, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <img src="/favicon.svg" width={size} height={size} alt="" className="shrink-0" />
      <span className="font-semibold tracking-tight text-foreground">FFASTLINK</span>
    </span>
  );
}
