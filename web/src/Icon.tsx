// The tool icons from the canvas design.
const icons = {
  debug: <><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" /><rect x="7" y="8.5" width="10" height="11" rx="5" /><path d="M12 12v7M3 13h4M17 13h4M4 7l3 2.5M20 7l-3 2.5M4 19.5l3-2.5M20 19.5l-3-2.5" /></>,
  usages: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21M8 10.5h5" /></>,
  decl: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" /></>,
  search: <><circle cx="10" cy="10" r="6" /><path d="M14.5 14.5L20 20M19 2.5v4M17 4.5h4" /></>,
  pin: <><path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z" /><circle cx="12" cy="9.8" r="2.3" /></>,
};

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}
