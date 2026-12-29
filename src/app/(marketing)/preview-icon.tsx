const PATHS = {
  arrow: "M4 12h16m-6-6 6 6-6 6",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2",
  overview: "M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z",
  calendar: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-14 5h2",
  check: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 12l3 3 7-7",
  circle: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z",
  people: "M11 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 20v-2c0-5 12-5 12 0v2H2ZM15 5a3 3 0 0 1 0 6m2 3q5 0 5 6h-5",
  money: "M2 5h20v13H2zM15 11.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM5 21h14",
  shop: "M3 10l2-7h14l2 7q-3 5-6 0-3 5-6 0-3 5-6 0ZM5 13v8h14v-8m-10 8v-5h5v5",
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z",
  photo: "M5 3h16v15H5zM2 6v15h16M7 16l4-5 3 3 2-2 3 4M9 7h1",
  settings: "M3 6h5m5 0h8M3 18h9m5 0h4M8 3h5v6H8zM12 15h5v6h-5z",
  notes: "M5 2h10l4 4v16H5zM14 2v5h5M9 12h6m-6 4h6",
  messages: "M3 3h14v11H8l-5 4zM9 17h7l5 4V8",
  list: "M3 6l2 2 4-4M3 16l2 2 4-4m3-8h9m-9 10h9",
  tv: "M2 6h20v14H2zM9 2l3 4 3-4M10 10l5 3-5 3z",
  upload: "M4 15v6h16v-6M12 16V3m-5 5 5-5 5 5",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2",
  shield: "M12 2 3 6v5q1 8 9 11 8-3 9-11V6zM8 12l3 3 5-6",
  link: "M10 7H7a5 5 0 0 0 0 10h3m4-10h3a5 5 0 0 1 0 10h-3M8 12h8",
  qr: "M2 2h7v7H2zM15 2h7v7h-7zM2 15h7v7H2zM5 5h1v1H5zM18 5h1v1h-1zM5 18h1v1H5zM12 2v4m0 3v3H8m-6 0h3m7 3h4v4h-4v3m7-10h3v4m-3 2v4h3",
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-4" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}
