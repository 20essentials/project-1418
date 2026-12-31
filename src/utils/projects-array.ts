import { baseUrl } from "@/utils/functions";

export interface CatalogProject {
  id: string;
  title: string;
  category: string;
  description: string;
  cover: string;
  link: string;
  keywords?: string[];
}

export const projects: CatalogProject[] = [
  {
    id: "wedding-coil",
    title: "Wedding Coil",
    category: "Scroll-driven 3D reel",
    description:
      "Otto storie di matrimonio in un reel WebGL curvo, scandito dallo scroll e dalle immagini del portfolio di Stefano Lunardi.",
    cover: baseUrl("/assets/wedding-coil/cover-desktop.avif").toString(),
    link: baseUrl("/wedding-coil"),
    keywords: ["wedding", "coil", "reel", "stefano lunardi"],
  },
  {
    id: "hinge",
    title: "HINGE",
    category: "Folding 3D portfolio wall",
    description:
      "Twelve mechanical tiles that break apart in a diagonal cascade to reveal the next project cover.",
    cover: baseUrl("/assets/hinge/cover-desktop.avif").toString(),
    link: baseUrl("/hinge"),
    keywords: ["tiles", "folding wall", "cascade", "mechanical"],
  },
  {
    id: "slipstream",
    title: "Slipstream",
    category: "Street photography scroll",
    description:
      "Eight night photographs of Japan stream past on a Catmull-Rom camera rail, with tap-to-inspect prints.",
    cover: baseUrl("/assets/slipstream/cover-desktop.avif").toString(),
    link: baseUrl("/slipstream"),
    keywords: [
      "street photography",
      "japan",
      "tokyo",
      "osaka",
      "neon",
      "catmull-rom",
    ],
  },
  {
    id: "kitchen-exposure",
    title: "Kitchen Exposure",
    category: "Kitchen renovations gallery",
    description:
      "A staggered wall of twelve kitchen renovations where the chosen photo lifts out of the grid and flies to a centered viewport-fitting frame.",
    cover: baseUrl("/assets/kitchen-exposure/cover-desktop.avif").toString(),
    link: baseUrl("/kitchen-exposure"),
    keywords: [
      "kitchen",
      "renovations",
      "gallery",
      "photo wall",
      "exposure",
      "lightbox",
      "staggered",
    ],
  },
  {
    id: "tidal-lens",
    title: "Tidal Lens",
    category: "Interactive glass lens",
    description:
      "A grayscale photograph revealed in colour through a glass lens that follows the pointer with wobble, ripple and rim streaks.",
    cover: baseUrl("/assets/tidal-lens/cover-desktop.avif").toString(),
    link: baseUrl("/tidal-lens"),
    keywords: [
      "404",
      "not found",
      "tidal lens",
      "glass",
      "mousemove",
      "lens",
      "grayscale",
      "before after",
      "project-1421",
    ],
  },
  {
    id: "the-last-ferry",
    title: "The Last Ferry",
    category: "Illustrated page-turn story",
    description:
      "A four-spread night crossing told through city photographs and a tactile 24-strip page turn.",
    cover: baseUrl("/assets/slipstream/dotonbori-canal.avif").toString(),
    link: baseUrl("/the-last-ferry"),
    keywords: ["book", "page turn", "ferry", "editorial", "story"],
  },
];

const normalize = (value: string): string => value.trim().toLowerCase();

export const findProject = (query: string): CatalogProject | undefined => {
  const needle = normalize(query);
  if (!needle) return undefined;
  return projects.find((project) => {
    const haystack = [
      project.id,
      project.title,
      ...(project.keywords ?? []),
    ].map(normalize);
    return haystack.some(
      (entry) =>
        entry === needle || entry.includes(needle) || needle.includes(entry),
    );
  });
};

export const hasProject = (query: string): boolean =>
  findProject(query) !== undefined;
