export function Logo({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="28" height="28" rx="6" className="stroke-cyan-500/70 dark:stroke-cyan-400/70" strokeWidth="1.75" />
      <path d="M7 22L22 10V22H7Z" className="fill-cyan-500/15 stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M16 14.5L23.5 8.5" className="stroke-cyan-500 dark:stroke-cyan-400" strokeWidth="2" strokeLinecap="round" />
      <path d="M20.5 8L24 8.2L23.2 11.6" className="stroke-cyan-500 dark:stroke-cyan-400" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="14.5" r="2" className="fill-violet-500 dark:fill-violet-400" />
    </svg>
  );
}
