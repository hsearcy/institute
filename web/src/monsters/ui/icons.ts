import type {
  MonsterElement,
  MonsterSpeciesId,
  NpcPortraitId,
} from "@institute/shared";

export function portraitUrl(speciesId: MonsterSpeciesId): string {
  return `/assets/portraits/${speciesId}.webp`;
}

export function npcPortraitUrl(portraitId: NpcPortraitId): string {
  return `/assets/portraits/npc-${portraitId}.webp`;
}

export function npcBustUrl(portraitId: NpcPortraitId): string {
  return `/assets/portraits/busts/npc-${portraitId}.webp`;
}

export interface ElementTheme {
  label: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  btnTop: string;
  btnBottom: string;
  btnShadow: string;
  btnRing: string;
  powerTop: string;
  powerBottom: string;
  powerShadow: string;
  portraitRing: string;
  portraitTint: string;
}

export const ELEMENT_THEMES: Record<MonsterElement, ElementTheme> = {
  normal: {
    label: "NORMAL",
    pillBg: "#9b8c7d",
    pillBorder: "#6b5d50",
    pillText: "#fffdf8",
    btnTop: "#b8a898",
    btnBottom: "#8f7e6e",
    btnShadow: "#5e5044",
    btnRing: "#f5ede2",
    powerTop: "#9e8e7e",
    powerBottom: "#756556",
    powerShadow: "#4a3e33",
    portraitRing: "#9b8c7d",
    portraitTint: "#f7f2ea",
  },
  fire: {
    label: "FIRE",
    pillBg: "#f26133",
    pillBorder: "#c43f1c",
    pillText: "#fffaf2",
    btnTop: "#fb923c",
    btnBottom: "#ea580c",
    btnShadow: "#b53c08",
    btnRing: "#ffe4b8",
    powerTop: "#f95738",
    powerBottom: "#d62828",
    powerShadow: "#961818",
    portraitRing: "#f26133",
    portraitTint: "#fff3e2",
  },
  grass: {
    label: "GRASS",
    pillBg: "#3ba95a",
    pillBorder: "#257a3d",
    pillText: "#f8fff9",
    btnTop: "#62c771",
    btnBottom: "#359b4f",
    btnShadow: "#206c33",
    btnRing: "#d7f8d9",
    powerTop: "#36b37e",
    powerBottom: "#1d8258",
    powerShadow: "#12573a",
    portraitRing: "#3ba95a",
    portraitTint: "#eef9ee",
  },
  water: {
    label: "WATER",
    pillBg: "#2ea8c4",
    pillBorder: "#1b7892",
    pillText: "#f5fdff",
    btnTop: "#4fc3de",
    btnBottom: "#2390b0",
    btnShadow: "#14637c",
    btnRing: "#cff4fc",
    powerTop: "#2b9fd9",
    powerBottom: "#1b6fb8",
    powerShadow: "#114980",
    portraitRing: "#2ea8c4",
    portraitTint: "#edf9fc",
  },
  electric: {
    label: "ELECTRIC",
    pillBg: "#f0b429",
    pillBorder: "#c2860e",
    pillText: "#473004",
    btnTop: "#fbd34d",
    btnBottom: "#e5a014",
    btnShadow: "#ad7308",
    btnRing: "#fff3c2",
    powerTop: "#f59e0b",
    powerBottom: "#d97706",
    powerShadow: "#9a4f04",
    portraitRing: "#eab023",
    portraitTint: "#fffbe6",
  },
  rock: {
    label: "ROCK",
    pillBg: "#a68558",
    pillBorder: "#755a36",
    pillText: "#fffaf2",
    btnTop: "#c4a374",
    btnBottom: "#937145",
    btnShadow: "#614828",
    btnRing: "#f4e6d0",
    powerTop: "#9b64df",
    powerBottom: "#713cb5",
    powerShadow: "#4a247c",
    portraitRing: "#9b7648",
    portraitTint: "#f7f1e6",
  },
  flying: {
    label: "FLYING",
    pillBg: "#7298e6",
    pillBorder: "#456bbd",
    pillText: "#f8fbff",
    btnTop: "#8db2f7",
    btnBottom: "#5c83d6",
    btnShadow: "#38579e",
    btnRing: "#e0ecff",
    powerTop: "#5aa9e6",
    powerBottom: "#307bb8",
    powerShadow: "#1c5280",
    portraitRing: "#7298e6",
    portraitTint: "#eff5ff",
  },
  bug: {
    label: "BUG",
    pillBg: "#7fa832",
    pillBorder: "#53751a",
    pillText: "#fbfff2",
    btnTop: "#9bc748",
    btnBottom: "#739c28",
    btnShadow: "#4a6914",
    btnRing: "#ebf8cc",
    powerTop: "#6db340",
    powerBottom: "#458222",
    powerShadow: "#2b5712",
    portraitRing: "#7fa832",
    portraitTint: "#f2fae8",
  },
  dark: {
    label: "DARK",
    pillBg: "#574861",
    pillBorder: "#32273b",
    pillText: "#faf4ff",
    btnTop: "#756182",
    btnBottom: "#4f3e59",
    btnShadow: "#2e2236",
    btnRing: "#e5d9f2",
    powerTop: "#6a4c7d",
    powerBottom: "#412a52",
    powerShadow: "#241630",
    portraitRing: "#574861",
    portraitTint: "#f3eef7",
  },
  fighting: {
    label: "FIGHTING",
    pillBg: "#c44b38",
    pillBorder: "#8a2d1f",
    pillText: "#fff7f2",
    btnTop: "#de6854",
    btnBottom: "#b53f2c",
    btnShadow: "#782518",
    btnRing: "#ffdcd4",
    powerTop: "#d44b2c",
    powerBottom: "#9e2d16",
    powerShadow: "#661a0a",
    portraitRing: "#c44b38",
    portraitTint: "#fdf0ec",
  },
  ground: {
    label: "GROUND",
    pillBg: "#c48e47",
    pillBorder: "#875c24",
    pillText: "#fffaf0",
    btnTop: "#dba863",
    btnBottom: "#b07c38",
    btnShadow: "#754e1d",
    btnRing: "#fae8cc",
    powerTop: "#c98532",
    powerBottom: "#945a1a",
    powerShadow: "#5e370c",
    portraitRing: "#c48e47",
    portraitTint: "#faf3e6",
  },
  fairy: {
    label: "FAIRY",
    pillBg: "#e07aa0",
    pillBorder: "#a84a6e",
    pillText: "#fff7fa",
    btnTop: "#f099b9",
    btnBottom: "#cf698f",
    btnShadow: "#943e5f",
    btnRing: "#ffe0ec",
    powerTop: "#e36ca0",
    powerBottom: "#b8467a",
    powerShadow: "#7d2850",
    portraitRing: "#e07aa0",
    portraitTint: "#fdf0f5",
  },
  steel: {
    label: "STEEL",
    pillBg: "#748b9c",
    pillBorder: "#485c6b",
    pillText: "#f7fbff",
    btnTop: "#94abbd",
    btnBottom: "#667e91",
    btnShadow: "#3f5261",
    btnRing: "#e1edf5",
    powerTop: "#6f8fa6",
    powerBottom: "#466278",
    powerShadow: "#2b4052",
    portraitRing: "#748b9c",
    portraitTint: "#eef4f8",
  },
  ghost: {
    label: "GHOST",
    pillBg: "#6a54a6",
    pillBorder: "#412f75",
    pillText: "#f7f3ff",
    btnTop: "#8972c4",
    btnBottom: "#5c4596",
    btnShadow: "#372663",
    btnRing: "#e4dbff",
    powerTop: "#7c5ec2",
    powerBottom: "#4c328c",
    powerShadow: "#2b1957",
    portraitRing: "#6a54a6",
    portraitTint: "#f2eeff",
  },
  poison: {
    label: "POISON",
    pillBg: "#9b4db8",
    pillBorder: "#682982",
    pillText: "#fdf5ff",
    btnTop: "#b86cd4",
    btnBottom: "#8a3da6",
    btnShadow: "#58216e",
    btnRing: "#f4dbff",
    powerTop: "#a84ec7",
    powerBottom: "#772b94",
    powerShadow: "#4a175e",
    portraitRing: "#9b4db8",
    portraitTint: "#f8edfc",
  },
  psychic: {
    label: "PSYCHIC",
    pillBg: "#d65a96",
    pillBorder: "#9c3266",
    pillText: "#fff5fa",
    btnTop: "#ed7bb2",
    btnBottom: "#c44985",
    btnShadow: "#872957",
    btnRing: "#ffdbed",
    powerTop: "#de5d9e",
    powerBottom: "#ad3672",
    powerShadow: "#731e49",
    portraitRing: "#d65a96",
    portraitTint: "#fdf0f6",
  },
  ice: {
    label: "ICE",
    pillBg: "#5ec2f2",
    pillBorder: "#237fb5",
    pillText: "#0c2d48",
    btnTop: "#8be0ff",
    btnBottom: "#46afe6",
    btnShadow: "#1e6b9e",
    btnRing: "#e0f8ff",
    powerTop: "#64d2ff",
    powerBottom: "#258fd4",
    powerShadow: "#145687",
    portraitRing: "#5ec2f2",
    portraitTint: "#eefaff",
  },
  dragon: {
    label: "DRAGON",
    pillBg: "#7357d6",
    pillBorder: "#432c96",
    pillText: "#f8f5ff",
    btnTop: "#9478f2",
    btnBottom: "#6649c9",
    btnShadow: "#3d268c",
    btnRing: "#ebe3ff",
    powerTop: "#8b6cf0",
    powerBottom: "#5638b8",
    powerShadow: "#2f1b78",
    portraitRing: "#7357d6",
    portraitTint: "#f2eeff",
  },
};

export function elementIconSvg(element: MonsterElement, size = 16): string {
  const s = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"`;
  switch (element) {
    case "normal":
      return `<svg ${s}><circle cx="12" cy="14" r="4.5" fill="currentColor"/><circle cx="7.4" cy="9.4" r="2.1" fill="currentColor"/><circle cx="12" cy="7.4" r="2.2" fill="currentColor"/><circle cx="16.6" cy="9.4" r="2.1" fill="currentColor"/></svg>`;
    case "fire":
      return `<svg ${s}><path d="M12.9 2.1c.6 3.1-1.9 5.3-1.9 7.8 0 1.2.8 2 1.8 2 1.3 0 2.1-1.1 2.2-2.6 2.5 1.8 4.1 4.6 4.1 7.6 0 3.7-3.1 6.3-7.1 6.3s-7.1-2.7-7.1-6.6c0-3.4 2.2-6.5 4.8-8.7.1 1.5.9 2.4 1.8 2.4-.2-3 .5-5.9 1.4-8.2Z" fill="currentColor"/><path d="M12 13.6c1.4 1.2 2.4 2.6 2.4 4.3 0 1.6-1.1 2.7-2.4 2.7s-2.4-1.1-2.4-2.5c0-1.6 1-3.1 2.4-4.5Z" fill="#ffb74d"/></svg>`;
    case "grass":
      return `<svg ${s}><path d="M19.8 4.2c-6.8.3-12.1 3.7-13.9 9.5-.5 1.7-.4 3.4.3 4.8l-1.9 1.9a1.2 1.2 0 1 0 1.7 1.7l1.9-1.9c1.4.7 3.2.8 4.9.3 5.8-1.8 9.2-7.1 9.5-13.9 0-1.4-1.1-2.5-2.5-2.4Z" fill="currentColor"/><path d="M8.4 15.6c2.2-2.3 5.2-4.6 8.5-6.2" stroke="#eaffdf" stroke-width="2" stroke-linecap="round"/></svg>`;
    case "water":
      return `<svg ${s}><path d="M12 2.4c-3.5 5-6.8 8.7-6.8 12.6a6.8 6.8 0 1 0 13.6 0C18.8 11.1 15.5 7.4 12 2.4Z" fill="currentColor"/><path d="M9.4 15.2c0 1.8 1.2 3.1 2.9 3.3" stroke="#e4fbff" stroke-width="2" stroke-linecap="round"/></svg>`;
    case "electric":
      return `<svg ${s}><path d="M13.6 2.2 5.3 13.1h5.6l-1.4 8.7 9.2-11.4h-5.6l.5-8.2Z" fill="currentColor" stroke="currentColor" stroke-width="0.8" stroke-linejoin="round"/></svg>`;
    case "rock":
      return `<svg ${s}><path d="M6.5 5.2 14.8 3.6 20.5 10l-2.6 8.8-9.5 1.6L3.6 13 6.5 5.2Z" fill="currentColor"/><path d="M14.8 3.6 12.2 11.6 17.9 18.8M12.2 11.6 3.6 13" stroke="#fff4e0" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/></svg>`;
    case "flying":
      return `<svg ${s}><path d="M20.5 5.2c-6.2.4-11.4 3.4-15.8 8.6 2.8-.2 5.2.1 7.1.8-2.4 1.3-4.6 3-6.4 5 5.6-.7 10.6-3.4 13.9-8.1 1-1.5 1.7-3.6 1.2-6.3Z" fill="currentColor"/><path d="M9.8 13.2c2.8-2 5.8-3.6 9-4.6" stroke="#eff7ff" stroke-width="1.7" stroke-linecap="round" opacity="0.85"/></svg>`;
    case "bug":
      return `<svg ${s}><path d="M9.2 4.2 7 2.4M14.8 4.2 17 2.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="12" cy="13.5" rx="5.2" ry="6.6" fill="currentColor"/><path d="M12 7.2v12.6M7.2 11.4H4.2M7 14.8H4.5M16.8 11.4h3M17 14.8h2.5" stroke="#f2fae8" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="6.6" r="2.6" fill="currentColor"/></svg>`;
    case "dark":
      return `<svg ${s}><path d="M16.8 4.2a8.2 8.2 0 1 0 3.2 14.6A6.8 6.8 0 0 1 16.8 4.2Z" fill="currentColor"/><path d="M16.8 8.2 17.7 10.3 19.8 11.2 17.7 12.1 16.8 14.2 15.9 12.1 13.8 11.2 15.9 10.3Z" fill="#f3e8ff"/></svg>`;
    case "fighting":
      return `<svg ${s}><path d="M6.4 10.2c0-1.6 1.2-2.8 2.6-2.8h6.4c1.7 0 3.1 1.3 3.1 3v4.4c0 2.9-2.2 5.2-5.2 5.2h-2.2c-2.6 0-4.7-2-4.7-4.6v-5.2Z" fill="currentColor"/><path d="M9.4 7.4v4.1M12.3 7.4v4.1M15.2 7.4v4.1M7.6 14.2h7.6" stroke="#fff3ec" stroke-width="1.5" stroke-linecap="round"/></svg>`;
    case "ground":
      return `<svg ${s}><path d="M3 18.2 9.4 7.2l3.8 6.4 2.4-3.6L21 18.2H3Z" fill="currentColor"/><path d="M9.4 7.2 11 11.2l-2.4 1.6" stroke="#fff4dc" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/></svg>`;
    case "fairy":
      return `<svg ${s}><path d="M12 2.8 14.4 9.6 21.2 12l-6.8 2.4L12 21.2l-2.4-6.8L2.8 12l6.8-2.4L12 2.8Z" fill="currentColor"/><circle cx="12" cy="12" r="2.3" fill="#fff5f9"/></svg>`;
    case "steel":
      return `<svg ${s}><path d="M12 3 19.6 7.4v9.2L12 21 4.4 16.6V7.4L12 3Z" fill="currentColor"/><path d="M12 7.2 16 9.5v4.9L12 16.8 8 14.4V9.5L12 7.2Z" fill="#e8f3fa"/></svg>`;
    case "ghost":
      return `<svg ${s}><path d="M12 3.2c-4.2 0-7.2 3.2-7.2 7.6v8.6l2.6-2 2.3 2 2.3-2 2.3 2 2.3-2 2.6 2v-8.6c0-4.4-3-7.6-7.2-7.6Z" fill="currentColor"/><circle cx="9.6" cy="10.4" r="1.4" fill="#f5f0ff"/><circle cx="14.4" cy="10.4" r="1.4" fill="#f5f0ff"/></svg>`;
    case "poison":
      return `<svg ${s}><path d="M12 3.2c-3.4 4.2-6 7.4-6 11a6 6 0 1 0 12 0c0-3.6-2.6-6.8-6-11Z" fill="currentColor"/><circle cx="10" cy="14.4" r="1.5" fill="#f8e8ff"/><circle cx="14.2" cy="12.2" r="1.1" fill="#f8e8ff"/></svg>`;
    case "psychic":
      return `<svg ${s}><path d="M2.8 12c2.4-4 5.6-6 9.2-6s6.8 2 9.2 6c-2.4 4-5.6 6-9.2 6s-6.8-2-9.2-6Z" fill="currentColor"/><circle cx="12" cy="12" r="3.2" fill="#ffeaf4"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>`;
    case "ice":
      return `<svg ${s}><path d="M12 2.4v19.2M3.7 7.2l16.6 9.6M20.3 7.2 3.7 16.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M9.6 4.4 12 6.6l2.4-2.2M9.6 19.6 12 17.4l2.4 2.2M5.2 10.6 7.8 9.6 6.8 7M18.8 13.4 16.2 14.4l1 2.6M17.2 7 16.2 9.6l2.6 1M6.8 17l1-2.6-2.6-1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="#f0fcff" stroke="currentColor" stroke-width="1.4"/></svg>`;
    case "dragon":
      return `<svg ${s}><path d="M12 2.4 15.2 7.2 21 5.6 17.8 11.4 20.6 15.6 15.2 16 12 21.6 8.8 16 3.4 15.6 6.2 11.4 3 5.6 8.8 7.2 12 2.4Z" fill="currentColor"/><path d="M12 7.4 14.2 11.8 12 16.4 9.8 11.8 12 7.4Z" fill="#ffe79e"/></svg>`;
  }
}

export function moveBurstIconSvg(element: MonsterElement, isPower: boolean, size = 24): string {
  if (!isPower) return elementIconSvg(element, size);
  const s = `width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" aria-hidden="true"`;
  return `<svg ${s}>
    <path d="M14 2.5 16.9 9l7.1-.7-4.5 5.4 4.1 5.9-7-.9L14 25.5l-2.6-6.8-7 .9 4.1-5.9L4 8.3 11.1 9 14 2.5Z" fill="#fff7d6" stroke="#fff7d6" stroke-width="1" stroke-linejoin="round"/>
    <circle cx="14" cy="14" r="4.6" fill="currentColor"/>
  </svg>`;
}

export const UI_ICONS = {
  orb: (size = 24) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="iwOrbG" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#b9fffb"/>
        <stop offset="48%" stop-color="#33c5cf"/>
        <stop offset="100%" stop-color="#14748c"/>
      </radialGradient>
    </defs>
    <circle cx="16" cy="16" r="13.5" fill="url(#iwOrbG)" stroke="#2c3e45" stroke-width="2.2"/>
    <path d="M3.2 16h25.6" stroke="#2c3e45" stroke-width="2.4"/>
    <path d="M5 17.6a11.3 11.3 0 0 0 22 0H5Z" fill="#f3fcfd" opacity="0.88"/>
    <circle cx="16" cy="16" r="4.4" fill="#fffbf0" stroke="#2c3e45" stroke-width="2.2"/>
    <circle cx="16" cy="16" r="1.9" fill="#4fe0e8"/>
    <ellipse cx="11.2" cy="9.6" rx="3.4" ry="2" transform="rotate(-24 11.2 9.6)" fill="#ffffff" opacity="0.72"/>
  </svg>`,

  berry: (size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 6.5c2.2-2.6 5.6-3 7-2.2-.8 2.4-2.8 4-5.4 4.2" fill="#52c468" stroke="#3c2f27" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12 6.5c-1.8-2.2-4.6-2.5-5.8-1.8.6 2 2.2 3.3 4.4 3.5" fill="#77db7f" stroke="#3c2f27" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12 7.4c4.3 0 7.2 3 6.8 7.2-.4 3.8-3.4 6.6-6.8 6.6s-6.4-2.8-6.8-6.6C4.8 10.4 7.7 7.4 12 7.4Z" fill="#ec5680" stroke="#3c2f27" stroke-width="1.8"/>
    <ellipse cx="9.6" cy="11.8" rx="1.6" ry="2.5" transform="rotate(-18 9.6 11.8)" fill="#ffd1df" opacity="0.8"/>
  </svg>`,

  bestiary: (size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="4" y="3.2" width="16" height="17.6" rx="3" fill="#e59a38" stroke="#3c2f27" stroke-width="1.8"/>
    <path d="M8 3.2v17.6" stroke="#3c2f27" stroke-width="1.8"/>
    <circle cx="14.2" cy="11.5" r="3.2" fill="#fff8e4" stroke="#3c2f27" stroke-width="1.5"/>
    <path d="M14.2 9.4v4.2M12.1 11.5h4.2" stroke="#d95b38" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,

  soundOn: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4.5 9.5h3.8L13.5 5v14l-5.2-4.5H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor"/>
    <path d="M16.8 8.6a4.8 4.8 0 0 1 0 6.8M19.4 6.2a8.2 8.2 0 0 1 0 11.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
  </svg>`,

  soundOff: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4.5 9.5h3.8L13.5 5v14l-5.2-4.5H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor" opacity="0.65"/>
    <path d="m16.5 9.2 5 5.6m0-5.6-5 5.6" stroke="#d64545" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,

  musicOn: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M9 17.5V6.6l10-2.1v10.8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="6.5" cy="17.8" r="2.7" fill="currentColor"/>
    <circle cx="16.5" cy="15.5" r="2.7" fill="currentColor"/>
  </svg>`,

  musicOff: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M9 17.5V6.6l10-2.1v10.8" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>
    <circle cx="6.5" cy="17.8" r="2.7" fill="currentColor" opacity="0.45"/>
    <circle cx="16.5" cy="15.5" r="2.7" fill="currentColor" opacity="0.45"/>
    <path d="M4.5 4.5 19.5 19.5" stroke="#d64545" stroke-width="2.3" stroke-linecap="round"/>
  </svg>`,

  sun: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="4.8" fill="#f5a623" stroke="#3c2f27" stroke-width="1.6"/>
    <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7" stroke="#d98218" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  dusk: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M18.8 14.4A7.2 7.2 0 0 1 9.6 5.2a7.2 7.2 0 1 0 9.2 9.2Z" fill="#f4b942" stroke="#3c2f27" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="17.5" cy="6.5" r="1.3" fill="#e87946"/>
  </svg>`,

  journal: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M5 4.5h9.5A3.5 3.5 0 0 1 18 8v11.5H7.5A2.5 2.5 0 0 1 5 17V4.5Z" fill="#5fb49c" stroke="#3c2f27" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M8.5 9h6M8.5 12.5h4.5" stroke="#fffbf0" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  run: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 9h8M2.5 13h7M5 17h5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" opacity="0.6"/>
    <path d="M13 6.5 19.5 12 13 17.5V14H9.5v-4H13V6.5Z" fill="currentColor"/>
  </svg>`,

  swap: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M7 8h11l-3-3M17 16H6l3 3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  speaker: (size = 15) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 9.5h3.5L13 5v14l-5.5-4.5H4v-5Z" fill="currentColor"/>
    <path d="M16.5 9a4.5 4.5 0 0 1 0 6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
  </svg>`,

  sparkle: (size = 15) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2.5 14.3 9.7 21.5 12l-7.2 2.3L12 21.5l-2.3-7.2L2.5 12l7.2-2.3L12 2.5Z" fill="currentColor"/>
  </svg>`,

  crown: (size = 14) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M3 18h18l1-10-5.5 4L12 5l-4.5 7L2 8l1 10Z" fill="#f5b82e" stroke="#6d4708" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>`,

  mystery: (size = 24) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M9.2 9.2a3.1 3.1 0 1 1 4.8 2.6c-.9.6-1.6 1.2-1.6 2.3v.6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="12.4" cy="18.2" r="1.4" fill="currentColor"/>
  </svg>`,

  party: (size = 19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="7.5" cy="8" r="3" fill="#ff944d" stroke="#3c2f27" stroke-width="1.6"/>
    <circle cx="16.5" cy="8" r="3" fill="#4cc7d4" stroke="#3c2f27" stroke-width="1.6"/>
    <circle cx="12" cy="15.8" r="3.4" fill="#68cc73" stroke="#3c2f27" stroke-width="1.6"/>
  </svg>`,

  coin: (size = 19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9.2" fill="#f7c844" stroke="#5c3a06" stroke-width="1.8"/>
    <circle cx="12" cy="12" r="6.2" fill="#ffe484" stroke="#c98512" stroke-width="1.2"/>
    <path d="M12 7.5 13.4 10.6 16.5 12l-3.1 1.4L12 16.5l-1.4-3.1L7.5 12l3.1-1.4L12 7.5Z" fill="#d98711"/>
  </svg>`,

  tonic: (size = 19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="9.5" y="3" width="5" height="3.2" rx="1" fill="#c98b4b" stroke="#3c2f27" stroke-width="1.6"/>
    <path d="M9.8 6.2h4.4v2.6l3.2 4.6a4.5 4.5 0 0 1-3.7 7.1h-3.4a4.5 4.5 0 0 1-3.7-7.1l3.2-4.6V6.2Z" fill="#4cd48c" stroke="#3c2f27" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M8.5 14.5h7" stroke="#e4fff0" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  map: (size = 19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M3.5 6.2 9 4l6 2.2 5.5-2.2v13.8L15 20l-6-2.2-5.5 2.2V6.2Z" fill="#f5e3b3" stroke="#3c2f27" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M9 4v13.8M15 6.2V20" stroke="#9e7b47" stroke-width="1.5"/>
    <circle cx="12" cy="11.5" r="2.1" fill="#e65c3a"/>
  </svg>`,

  badge: (size = 18, color = "#44b85e") => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2.6 19.6 7v10L12 21.4 4.4 17V7L12 2.6Z" fill="${color}" stroke="#3c2f27" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M12 6.2 14 10l4 .6-2.9 2.8.7 4-3.8-2-3.8 2 .7-4-2.9-2.8 4-.6 2-3.8Z" fill="#fff9db"/>
  </svg>`,

  quest: (size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="#ffe17d" stroke="#3c2f27" stroke-width="1.8"/>
    <path d="M12 5.5 14.2 10l4.8 2-4.8 2-2.2 4.5-2.2-4.5L5 12l4.8-2L12 5.5Z" fill="#e67e22" stroke="#3c2f27" stroke-width="1.2" stroke-linejoin="round"/>
  </svg>`,

  shop: (size = 19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 9.5 6 4.5h12l2 5H4Z" fill="#e86442" stroke="#3c2f27" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M5.5 9.5v10h13v-10" fill="#fff7e2" stroke="#3c2f27" stroke-width="1.7" stroke-linejoin="round"/>
    <rect x="9.5" y="13.5" width="5" height="6" rx="1" fill="#49a870" stroke="#3c2f27" stroke-width="1.4"/>
  </svg>`,

  pack: (size = 19) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M8.5 7V5.6a3.5 3.5 0 0 1 7 0V7" stroke="#3c2f27" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="4.5" y="7" width="15" height="13.5" rx="3.4" fill="#d97b3e" stroke="#3c2f27" stroke-width="1.7"/>
    <path d="M4.5 11.4c4.5 1.8 10.5 1.8 15 0" stroke="#3c2f27" stroke-width="1.6"/>
    <rect x="9.8" y="11" width="4.4" height="3.2" rx="1" fill="#ffe17d" stroke="#3c2f27" stroke-width="1.4"/>
  </svg>`,

  veil: (size = 17) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 14.5c2.2-2.2 4.6-2.2 6.8 0s4.6 2.2 6.8 0c1-.9 1.9-1.4 2.8-1.5" stroke="#6c5299" stroke-width="2" stroke-linecap="round"/>
    <path d="M3.5 9.8c2.6-2 5.4-2 8 0s5.4 2 8.5-.4" stroke="#9072bf" stroke-width="1.9" stroke-linecap="round"/>
    <circle cx="12" cy="18.2" r="1.4" fill="#7c5fb0"/>
  </svg>`,
};
