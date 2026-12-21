export type Accent = {
  key: string;
  /** Soft background gradient for the illustrated pack art. */
  bg: string;
  /** Deep, readable text colour that belongs to the palette. */
  ink: string;
  /** Very light tint for chips and highlights. */
  soft: string;
  /** Solid mid-tone used for tiny dots and bars. */
  solid: string;
};

const ACCENTS: Record<string, Accent> = {
  sage: {
    key: "sage",
    bg: "linear-gradient(145deg, #d6e5d1 0%, #eef3e3 52%, #bdd3b8 100%)",
    ink: "#203c2f",
    soft: "#e7f0e2",
    solid: "#5f896f",
  },
  clay: {
    key: "clay",
    bg: "linear-gradient(145deg, #f0d0be 0%, #f8e8da 52%, #e4b296 100%)",
    ink: "#5a2e1c",
    soft: "#f8e3d6",
    solid: "#b76b48",
  },
  aqua: {
    key: "aqua",
    bg: "linear-gradient(145deg, #c6e6e6 0%, #e8f5f2 52%, #9fd2d6 100%)",
    ink: "#134245",
    soft: "#dff1f0",
    solid: "#3e9ba2",
  },
  ink: {
    key: "ink",
    bg: "linear-gradient(145deg, #c7d1d8 0%, #edf0ee 52%, #9ba9b4 100%)",
    ink: "#17242c",
    soft: "#e4eaed",
    solid: "#62798a",
  },
  peach: {
    key: "peach",
    bg: "linear-gradient(145deg, #ffd7c5 0%, #fff0e4 52%, #ffbb9f 100%)",
    ink: "#682c17",
    soft: "#ffe8dc",
    solid: "#ea8a64",
  },
  gold: {
    key: "gold",
    bg: "linear-gradient(145deg, #f5dfa2 0%, #fdf4d8 52%, #e8c263 100%)",
    ink: "#4f3908",
    soft: "#fbf0cd",
    solid: "#c89a35",
  },
  berry: {
    key: "berry",
    bg: "linear-gradient(145deg, #e2bfd0 0%, #f6e7ee 52%, #cc9cb5 100%)",
    ink: "#4c2038",
    soft: "#f3e2ea",
    solid: "#a5658a",
  },
  rose: {
    key: "rose",
    bg: "linear-gradient(145deg, #f5cdd1 0%, #fdebed 52%, #e8abb3 100%)",
    ink: "#5c1f2a",
    soft: "#fbe0e3",
    solid: "#c66f7c",
  },
  slate: {
    key: "slate",
    bg: "linear-gradient(145deg, #ccd4dd 0%, #eef1f4 52%, #a6b2c0 100%)",
    ink: "#1e2a38",
    soft: "#e5eaf0",
    solid: "#687b92",
  },
  honey: {
    key: "honey",
    bg: "linear-gradient(145deg, #efd08c 0%, #fbecd0 52%, #dbad59 100%)",
    ink: "#4a310b",
    soft: "#f8e8c7",
    solid: "#b5852e",
  },
  lime: {
    key: "lime",
    bg: "linear-gradient(145deg, #d9eaa8 0%, #f4f8dd 52%, #bad674 100%)",
    ink: "#2e4212",
    soft: "#edf5d5",
    solid: "#84a63d",
  },
  plum: {
    key: "plum",
    bg: "linear-gradient(145deg, #d7c2e2 0%, #f1e8f5 52%, #b899ca 100%)",
    ink: "#3a2149",
    soft: "#ece1f2",
    solid: "#87649f",
  },
  sand: {
    key: "sand",
    bg: "linear-gradient(145deg, #e8dcc6 0%, #f8f3e9 52%, #d5c2a1 100%)",
    ink: "#463622",
    soft: "#f2eadc",
    solid: "#a58c63",
  },
  sky: {
    key: "sky",
    bg: "linear-gradient(145deg, #c3e0f1 0%, #eaf5fb 52%, #97c9e7 100%)",
    ink: "#143a52",
    soft: "#e0f0fa",
    solid: "#4c91ba",
  },
  coral: {
    key: "coral",
    bg: "linear-gradient(145deg, #ffcebc 0%, #fff0e8 52%, #ffa889 100%)",
    ink: "#5e2415",
    soft: "#ffe4d8",
    solid: "#e47a55",
  },
};

const FALLBACK = ACCENTS.sage;

export function getAccent(key: string | null | undefined): Accent {
  return (key && ACCENTS[key]) || FALLBACK;
}
