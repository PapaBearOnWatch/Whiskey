export type ShareDestination =
  | "linkedin"
  | "facebook"
  | "threads"
  | "bluesky"
  | "substack-notes"
  | "substack-article"
  | "dss"
  | "gads";

export type CountMode =
  | "characters"
  | "utf8-bytes"
  | "graphemes"
  | "none";

export interface PlatformProfile {
  id: ShareDestination;
  name: string;
  limit: number | null;
  countMode: CountMode;
  secondaryByteLimit?: number;
  description: string;
  tone: string;
}

export const SHARE_PLATFORMS: PlatformProfile[] = [
  {
    id: "linkedin",
    name: "LinkedIn",
    limit: 3000,
    countMode: "characters",
    description: "Professional posts and discussion",
    tone: "Professional, conversational, and informative",
  },
  {
    id: "facebook",
    name: "Facebook",
    limit: 5000,
    countMode: "characters",
    description: "Community posts and practical information",
    tone: "Friendly, accessible, and community-oriented",
  },
  {
    id: "threads",
    name: "Threads",
    limit: 500,
    countMode: "utf8-bytes",
    description: "Short conversational posts",
    tone: "Casual, direct, and engaging",
  },
  {
    id: "bluesky",
    name: "Bluesky",
    limit: 300,
    countMode: "graphemes",
    secondaryByteLimit: 3000,
    description: "Concise posts and discussion",
    tone: "Independent, informative, and thoughtful",
  },
  {
    id: "substack-notes",
    name: "Substack Notes",
    limit: 10000,
    countMode: "characters",
    description: "Short-form newsletter commentary",
    tone: "Personal, thoughtful, and conversational",
  },
  {
    id: "substack-article",
    name: "Substack Article",
    limit: null,
    countMode: "none",
    description: "Long-form newsletter article",
    tone: "Personal, detailed, and editorial",
  },
  {
    id: "dss",
    name: "Digital Street Smarts",
    limit: null,
    countMode: "none",
    description: "Independent editorial publication",
    tone: "Evidence-led, inquisitive, direct, and fair",
  },
  {
    id: "gads",
    name: "Golden Age Digital Security",
    limit: null,
    countMode: "none",
    description: "Practical cybersecurity education",
    tone: "Warm, accessible, patient, and conversational",
  },
];

export interface CharacterCount {
  used: number;
  limit: number | null;
  remaining: number | null;
  withinLimit: boolean;
  unit: string;
  secondaryUsed?: number;
  secondaryLimit?: number;
}

function countGraphemes(text: string): number {
  if (typeof Intl.Segmenter !== "undefined") {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });

    return Array.from(segmenter.segment(text)).length;
  }

  return Array.from(text).length;
}

function countCharacters(text: string): number {
  return Array.from(text).length;
}

function countUtf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function getCharacterCount(
  text: string,
  platform: PlatformProfile,
): CharacterCount {
  if (platform.countMode === "none" || platform.limit === null) {
    return {
      used: countCharacters(text),
      limit: null,
      remaining: null,
      withinLimit: true,
      unit: "characters",
    };
  }

  let used: number;
  let unit: string;

  switch (platform.countMode) {
    case "utf8-bytes":
      used = countUtf8Bytes(text);
      unit = "bytes";
      break;

    case "graphemes":
      used = countGraphemes(text);
      unit = "characters";
      break;

    default:
      used = countCharacters(text);
      unit = "characters";
      break;
  }

  const secondaryUsed =
    platform.secondaryByteLimit !== undefined
      ? countUtf8Bytes(text)
      : undefined;

  const withinPrimaryLimit = used <= platform.limit;

  const withinSecondaryLimit =
    platform.secondaryByteLimit === undefined ||
    (secondaryUsed !== undefined &&
      secondaryUsed <= platform.secondaryByteLimit);

  return {
    used,
    limit: platform.limit,
    remaining: Math.max(0, platform.limit - used),
    withinLimit: withinPrimaryLimit && withinSecondaryLimit,
    unit,
    secondaryUsed,
    secondaryLimit: platform.secondaryByteLimit,
  };
}

export function canCopyToPlatform(
  text: string,
  platform: PlatformProfile,
): boolean {
  return getCharacterCount(text, platform).withinLimit;
}
