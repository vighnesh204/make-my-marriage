const paths = {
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
