const P = {
  bag: "M6 8h12l1 12H5L6 8Zm3 0V7a3 3 0 0 1 6 0v1", undo: "M9 6 4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3", redo: "m15 6 5 5-5 5M20 11H10a5 5 0 0 0 0 10h3",
  text: "M5 7V5h14v2M12 5v14M9 19h6", photo: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01", layers: "m12 4 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5", shirt: "m8 4-5 3 2 5 2-1v9h10v-9l2 1 2-5-5-3a4 4 0 0 1-8 0Z",
  spark: "M12 3c.6 5 3.5 8.400 9 9-5.500.6-8.400 4-9 9-.6-5-3.500-8.400-9-9 5.500-.6 8.400-4 9-9Z", trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5", copy: "M9 9h11v11H9zM5 15H4V4h11v1", up: "M12 19V5M6 11l6-6 6 6", down: "M12 5v14M6 13l6 6 6-6",
  target: "M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", plus: "M12 5v14M5 12h14", minus: "M5 12h14", turnL: "M4 5v5h5M4.600 10a8 8 0 1 1-.4 4", turnR: "M20 5v5h-5M19.400 10a8 8 0 1 0 .4 4",
  close: "M6 6l12 12M18 6 6 18", save: "M12 4v11M7 11l5 5 5-5M5 20h14", check: "m5 12 5 5 9-10", out: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", in: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5", flip: "M12 3v18M8 7 3 17h5V7ZM16 7l5 10h-5V7Z",
  alignL: "M4 6h16M4 12h9M4 18h13", alignC: "M4 6h16M7.500 12h9M5.500 18h13", alignR: "M4 6h16M11 12h9M7 18h13", pen: "m4 20 1-4L16 5l3 3L8 19l-4 1Z",
};
export type IconName = keyof typeof P | "ornament";
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  if (name === "ornament") return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" aria-hidden><path d="M11 21V9a4.500 4.500 0 1 0-4.500 4.500c1.500 0 2.400-1 2.400-2.200M13 21V9a4.500 4.500 0 1 1 4.500 4.500c-1.500 0-2.400-1-2.400-2.200" /></svg>;
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[name]} /></svg>;
}
