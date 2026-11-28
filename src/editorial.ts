export interface EditorialBrief {
  id: string;
  projectName: string;
  headline: string;
  audience: string;
  editorialAngle: string;
  backgroundContext: string;
  writingStyle: string;
  seriesProfileId: string;
  specialInstructions: string;
  selectedStoryIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SeriesProfile {
  id: string;
  name: string;
  tagline: string;
  description: string;
  editorialGuidance: string;
  defaultAudience: string;
  defaultWritingStyle: string;
  createdAt: string;
  updatedAt: string;
}

const BRIEFS_STORAGE_KEY = "whiskey-editorial-briefs-v1";
const SERIES_STORAGE_KEY = "whiskey-series-profiles-v1";

const createId = (): string => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `whiskey-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const now = (): string => new Date().toISOString();

export const DEFAULT_SERIES_PROFILES: SeriesProfile[] = [
  {
    id: "old-tricks-new-format",
    name: "Old Tricks, New Format",
    tagline: "The scams change. The psychology doesn't.",
    description:
      "Explores how familiar forms of deception, manipulation, and consumer fraud reappear in modern digital environments.",
    editorialGuidance:
      "Connect modern digital scams with historical examples of familiar deceptive practices when the evidence supports the comparison. Help readers recognize the underlying psychology without suggesting that historically different practices are identical. Use relatable everyday experiences and explain what has changed, what has stayed the same, and what readers can learn.",
    defaultAudience: "Older adults and families",
    defaultWritingStyle:
      "Warm, conversational, historically grounded, plain English, informative without fearmongering.",
    createdAt: now(),
    updatedAt: now()
  }
];

function readArray<T>(key: string): T[] {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return [];

    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch (error) {
    console.error(`Could not read Whiskey storage: ${key}`, error);
    return [];
  }
}

function writeArray<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (error) {
    console.error(`Could not save Whiskey storage: ${key}`, error);
    throw new Error("Whiskey could not save this information locally.");
  }
}

export function loadEditorialBriefs(): EditorialBrief[] {
  return readArray<EditorialBrief>(BRIEFS_STORAGE_KEY);
}

export function saveEditorialBrief(brief: EditorialBrief): EditorialBrief[] {
  const briefs = loadEditorialBriefs();
  const updated = {
    ...brief,
    updatedAt: now()
  };

  const existingIndex = briefs.findIndex((item) => item.id === brief.id);

  if (existingIndex >= 0) {
    briefs[existingIndex] = updated;
  } else {
    briefs.unshift(updated);
  }

  writeArray(BRIEFS_STORAGE_KEY, briefs);
  return briefs;
}

export function deleteEditorialBrief(id: string): EditorialBrief[] {
  const updated = loadEditorialBriefs().filter((brief) => brief.id !== id);
  writeArray(BRIEFS_STORAGE_KEY, updated);
  return updated;
}

export function createEditorialBrief(
  values: Partial<EditorialBrief> = {}
): EditorialBrief {
  const timestamp = now();

  return {
    id: createId(),
    projectName: "",
    headline: "",
    audience: "Older adults and families",
    editorialAngle: "",
    backgroundContext: "",
    writingStyle: "Warm, conversational, plain English.",
    seriesProfileId: "",
    specialInstructions: "",
    selectedStoryIds: [],
    createdAt: timestamp,
    updatedAt: timestamp,
    ...values
  };
}

export function loadSeriesProfiles(): SeriesProfile[] {
  const saved = readArray<SeriesProfile>(SERIES_STORAGE_KEY);

  if (saved.length === 0) {
    writeArray(SERIES_STORAGE_KEY, DEFAULT_SERIES_PROFILES);
    return DEFAULT_SERIES_PROFILES;
  }

  const defaultsMissing = DEFAULT_SERIES_PROFILES.filter(
    (profile) => !saved.some((item) => item.id === profile.id)
  );

  if (defaultsMissing.length > 0) {
    const updated = [...saved, ...defaultsMissing];
    writeArray(SERIES_STORAGE_KEY, updated);
    return updated;
  }

  return saved;
}

export function saveSeriesProfile(profile: SeriesProfile): SeriesProfile[] {
  const profiles = loadSeriesProfiles();
  const updated = {
    ...profile,
    updatedAt: now()
  };

  const existingIndex = profiles.findIndex((item) => item.id === profile.id);

  if (existingIndex >= 0) {
    profiles[existingIndex] = updated;
  } else {
    profiles.unshift(updated);
  }

  writeArray(SERIES_STORAGE_KEY, profiles);
  return profiles;
}

export function deleteSeriesProfile(id: string): SeriesProfile[] {
  if (DEFAULT_SERIES_PROFILES.some((profile) => profile.id === id)) {
    throw new Error("The original Whiskey series profile cannot be deleted.");
  }

  const updated = loadSeriesProfiles().filter((profile) => profile.id !== id);
  writeArray(SERIES_STORAGE_KEY, updated);
  return updated;
}

export function buildEditorialBriefInstructions(
  brief: EditorialBrief,
  profile?: SeriesProfile
): string {
  const sections = [
    `Project: ${brief.projectName || "Untitled project"}`,
    brief.headline ? `Working headline: ${brief.headline}` : "",
    brief.audience ? `Intended audience: ${brief.audience}` : "",
    brief.editorialAngle ? `Editorial angle: ${brief.editorialAngle}` : "",
    brief.backgroundContext ? `Background context: ${brief.backgroundContext}` : "",
    brief.writingStyle ? `Writing style: ${brief.writingStyle}` : "",
    profile
      ? [
          `Series: ${profile.name}`,
          `Series tagline: ${profile.tagline}`,
          `Series guidance: ${profile.editorialGuidance}`
        ].join("\n")
      : "",
    brief.specialInstructions
      ? `Additional editor instructions: ${brief.specialInstructions}`
      : ""
  ];

  return sections.filter(Boolean).join("\n\n");
}
