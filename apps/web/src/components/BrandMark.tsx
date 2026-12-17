type BrandMarkProps = {
  size?: number;
  className?: string;
};

export default function BrandMark({ size = 34, className }: BrandMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label="Marca AgroDigital Twin"
      fill="none"
    >
      <path
        d="M20 3.5 35 11.5v17L20 36.5 5 28.5v-17L20 3.5Z"
        stroke="#1f5c45"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="m11.5 24 8.5-11 8.5 11" stroke="#1f5c45" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15.5 20.5h9" stroke="#1f5c45" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="20" cy="9.5" r="1.6" fill="#b86a3a" />
      <path d="m6 28.5 14 8 14-8M20 12v24.5" stroke="#1f5c45" strokeWidth="0.85" opacity="0.45" />
    </svg>
  );
}
