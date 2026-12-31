const paths = {
  check: "M5 12l4 4 10-10",
  blocked: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM5 5l14 14",
  alert: "M12 5v9m0 4v1",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  send: "M3 3l18 9-18 9 3-9-3-9ZM6 12h15",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M19 5 5 19",
  logout: "M10 3H4v18h6M9 12h12m-5-5 5 5-5 5",
  members: "M13 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM2 20v-1c0-6 15-6 15 0v1ZM16 5a3.5 3.5 0 0 1 0 6.5M18 15c3 1 4 2 4 5",
  shield: "M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6zM8 12l3 3 5-6",
  person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2c0-6 16-6 16 0v2Z",
  heart: "M12 21 3 12C-2 5 7 0 12 6c5-6 14-1 9 6Z",
  calendar: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2",
};

export type WeddingIconName = keyof typeof paths;

export function WeddingIcon({ name }: { name: WeddingIconName }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] shrink-0">
      <path d={paths[name]} />
    </svg>
  );
}
