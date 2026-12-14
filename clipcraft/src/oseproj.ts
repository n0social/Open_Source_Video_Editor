/** ClipCraft `.oseproj` v1 — see `docs/OSEPROJ.md`. */
import type { ClipColor, ClipEffectStub, ClipTransform, ClipVideo } from "./clip-schema";
import type { ProgramMonitorFit } from "./lib/sequenceSettings";
import { withClipVideoDefaults } from "./clip-schema";
import { isTimelineGap } from "./lib/timelineTrack";
import type {
  A1TimelineClip,
  A1TrackItem,
  ClipAudioLink,
  MediaAsset,
  TimelineTrackItem,
  TimelineTransition,
} from "./types";

export const OSEPROJ_SCHEMA_ID = "clipcraft.oseproj" as const;
export const OSEPROJ_VERSION = 1 as const;

export type OseprojMeta = { title: string; savedAt?: string };
export type OseprojSequence = {
  id: string;
  name: string;
  fps: number;
  width: number;
  height: number;
  programFit?: ProgramMonitorFit;
  showSafeMargins?: boolean;
};
export type OseprojBinAsset = {
  id: string;
  path: string;
  name: string;
  duration: number;
  width?: number;
  height?: number;
  hasAudio: boolean;
  hasVideo: boolean;
  sourceFps?: number;
  rotationDeg?: number;
};
export type OseprojTimelineClip = {
  id: string;
  kind?: "gap";
  assetId?: string;
  label?: string;
  trimIn?: number;
  trimOut?: number;
  audioTrimIn?: number;
  audioTrimOut?: number;
  duration?: number;
  audioLink?: ClipAudioLink;
  audioGainDb?: number;
  audioMuted?: boolean;
  transform?: Partial<ClipTransform>;
  color?: Partial<ClipColor>;
  video?: Partial<ClipVideo>;
  effects?: ClipEffectStub[];
};
export type OseprojTransition = {
  id: string;
  type: "crossDissolve";
  leadingClipId: string;
  trailingClipId: string;
  durationFrames: number;
};

export type OseprojA1Clip = {
  id: string;
  kind?: "gap";
  assetId?: string;
  label?: string;
  trimIn?: number;
  trimOut?: number;
  duration?: number;
  linkedVideoClipId?: string;
  linkState?: A1TimelineClip["linkState"];
  audioGainDb?: number;
  audioMuted?: boolean;
};

export type OseprojDocument = {
  schema: typeof OSEPROJ_SCHEMA_ID;
  version: typeof OSEPROJ_VERSION;
  meta: OseprojMeta;
  sequence: OseprojSequence;
  bin: { assets: OseprojBinAsset[] };
  timeline: {
    clips: OseprojTimelineClip[];
    a1Clips?: OseprojA1Clip[];
    a1Solo?: boolean;
    transitions?: OseprojTransition[];
  };
};
export type EditorProjectSnapshot = {
  title: string;
  sequence: OseprojSequence;
  assets: MediaAsset[];
  clips: TimelineTrackItem[];
  a1Clips: A1TrackItem[];
  a1Solo?: boolean;
  transitions?: TimelineTransition[];
};

const DEFAULT_SEQUENCE: OseprojSequence = {
  id: "sequence-1",
  name: "Sequence 1",
  fps: 30,
  width: 1920,
  height: 1080,
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function asString(v: unknown, field: string): string {
  if (typeof v !== "string" || !v.length) throw new Error(`Invalid .oseproj: ${field}`);
  return v;
}
function asNumber(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`Invalid .oseproj: ${field}`);
  return v;
}
function asBool(v: unknown, field: string): boolean {
  if (typeof v !== "boolean") throw new Error(`Invalid .oseproj: ${field}`);
  return v;
}

export function parseOseprojDocument(raw: unknown): OseprojDocument {
  if (!isRecord(raw) || raw.schema !== OSEPROJ_SCHEMA_ID || raw.version !== OSEPROJ_VERSION) {
    throw new Error("Unsupported or invalid .oseproj file");
  }
  if (!isRecord(raw.meta) || !isRecord(raw.sequence) || !isRecord(raw.bin) || !isRecord(raw.timeline)) {
    throw new Error("Invalid .oseproj: missing sections");
  }
  if (!Array.isArray(raw.bin.assets) || !Array.isArray(raw.timeline.clips)) {
    throw new Error("Invalid .oseproj: assets/clips must be arrays");
  }
  const sequence = raw.sequence;
  const doc: OseprojDocument = {
    schema: OSEPROJ_SCHEMA_ID,
    version: OSEPROJ_VERSION,
    meta: {
      title: asString(raw.meta.title, "meta.title"),
      savedAt: raw.meta.savedAt === undefined ? undefined : asString(raw.meta.savedAt, "meta.savedAt"),
    },
    sequence: {
      id: asString(sequence.id, "sequence.id"),
      name: asString(sequence.name, "sequence.name"),
      fps: asNumber(sequence.fps, "sequence.fps"),
      width: asNumber(sequence.width, "sequence.width"),
      height: asNumber(sequence.height, "sequence.height"),
      programFit:
        sequence.programFit === undefined
          ? undefined
          : (asString(sequence.programFit, "sequence.programFit") as ProgramMonitorFit),
      showSafeMargins:
        sequence.showSafeMargins === undefined
          ? undefined
          : asBool(sequence.showSafeMargins, "sequence.showSafeMargins"),
    },
    bin: {
      assets: raw.bin.assets.map((a, i) => {
        if (!isRecord(a)) throw new Error(`bin.assets[${i}]`);
        return {
          id: asString(a.id, "id"),
          path: asString(a.path, "path"),
          name: asString(a.name, "name"),
          duration: asNumber(a.duration, "duration"),
          width: a.width === undefined ? undefined : asNumber(a.width, "width"),
          height: a.height === undefined ? undefined : asNumber(a.height, "height"),
          hasAudio: asBool(a.hasAudio, "hasAudio"),
          hasVideo: asBool(a.hasVideo, "hasVideo"),
          sourceFps: a.sourceFps === undefined ? undefined : asNumber(a.sourceFps, "sourceFps"),
          rotationDeg:
            a.rotationDeg === undefined ? undefined : asNumber(a.rotationDeg, "rotationDeg"),
        };
      }),
    },
    timeline: {
      clips: raw.timeline.clips.map((c, i) => {
        if (!isRecord(c)) throw new Error(`timeline.clips[${i}]`);
        if (c.kind === "gap") {
          return {
            id: asString(c.id, "id"),
            kind: "gap" as const,
            duration: asNumber(c.duration, "duration"),
          };
        }
        return {
          id: asString(c.id, "id"),
          assetId: asString(c.assetId, "assetId"),
          label: asString(c.label, "label"),
          trimIn: asNumber(c.trimIn, "trimIn"),
          trimOut: asNumber(c.trimOut, "trimOut"),
          audioTrimIn:
            c.audioTrimIn === undefined ? undefined : asNumber(c.audioTrimIn, "audioTrimIn"),
          audioTrimOut:
            c.audioTrimOut === undefined ? undefined : asNumber(c.audioTrimOut, "audioTrimOut"),
          audioLink:
            c.audioLink === undefined
              ? undefined
              : (asString(c.audioLink, "audioLink") as ClipAudioLink),
          audioGainDb: c.audioGainDb === undefined ? undefined : asNumber(c.audioGainDb, "audioGainDb"),
          audioMuted: c.audioMuted === undefined ? undefined : asBool(c.audioMuted, "audioMuted"),
          transform: c.transform as Partial<ClipTransform> | undefined,
          color: c.color as Partial<ClipColor> | undefined,
          video: c.video as Partial<ClipVideo> | undefined,
          effects: c.effects as ClipEffectStub[] | undefined,
        };
      }),
      a1Clips: Array.isArray(raw.timeline.a1Clips)
        ? raw.timeline.a1Clips.map((c, i) => {
            if (!isRecord(c)) throw new Error(`timeline.a1Clips[${i}]`);
            if (c.kind === "gap") {
              return {
                id: asString(c.id, "id"),
                kind: "gap" as const,
                duration: asNumber(c.duration, "duration"),
              };
            }
            return {
              id: asString(c.id, "id"),
              assetId: asString(c.assetId, "assetId"),
              label: asString(c.label, "label"),
              trimIn: asNumber(c.trimIn, "trimIn"),
              trimOut: asNumber(c.trimOut, "trimOut"),
              linkedVideoClipId:
                c.linkedVideoClipId === undefined
                  ? undefined
                  : asString(c.linkedVideoClipId, "linkedVideoClipId"),
              linkState: c.linkState === undefined
                ? undefined
                : asString(c.linkState, "linkState") as A1TimelineClip["linkState"],
              audioGainDb:
                c.audioGainDb === undefined ? undefined : asNumber(c.audioGainDb, "audioGainDb"),
              audioMuted: c.audioMuted === undefined ? undefined : asBool(c.audioMuted, "audioMuted"),
            };
          })
        : undefined,
      a1Solo:
        raw.timeline.a1Solo === undefined ? undefined : asBool(raw.timeline.a1Solo, "a1Solo"),
      transitions: Array.isArray(raw.timeline.transitions)
        ? raw.timeline.transitions.map((t, i) => {
            if (!isRecord(t)) throw new Error(`timeline.transitions[${i}]`);
            const type = asString(t.type, "type");
            if (type !== "crossDissolve") throw new Error(`Unsupported transition type ${type}`);
            return {
              id: asString(t.id, "id"),
              type: "crossDissolve" as const,
              leadingClipId: asString(t.leadingClipId, "leadingClipId"),
              trailingClipId: asString(t.trailingClipId, "trailingClipId"),
              durationFrames: asNumber(t.durationFrames, "durationFrames"),
            };
          })
        : undefined,
    },
  };
  const ids = new Set(doc.bin.assets.map((a) => a.id));
  for (const c of doc.timeline.clips) {
    if (c.kind === "gap") {
      if ((c.duration ?? 0) <= 0) throw new Error(`Invalid gap duration on ${c.id}`);
      continue;
    }
    if (!c.assetId || !ids.has(c.assetId)) throw new Error(`Unknown assetId ${c.assetId}`);
    if ((c.trimOut ?? 0) <= (c.trimIn ?? 0)) throw new Error(`Invalid trim on ${c.id}`);
  }
  return doc;
}

export function oseprojToEditorSnapshot(doc: OseprojDocument): EditorProjectSnapshot {
  const assets = doc.bin.assets.map((a) => ({ ...a }));
  const byId = new Map(assets.map((a) => [a.id, a]));
  const clips: TimelineTrackItem[] = doc.timeline.clips.map((c) => {
    if (c.kind === "gap") {
      return { id: c.id, kind: "gap" as const, duration: c.duration ?? 0 };
    }
    return withClipVideoDefaults({
      id: c.id,
      assetId: c.assetId!,
      sourcePath: byId.get(c.assetId!)?.path ?? "",
      label: c.label ?? "",
      trimIn: c.trimIn ?? 0,
      trimOut: c.trimOut ?? 0,
      audioTrimIn: c.audioTrimIn,
      audioTrimOut: c.audioTrimOut,
      audioLink: c.audioLink,
      audioGainDb: c.audioGainDb,
      audioMuted: c.audioMuted,
      transform: c.transform,
      color: c.color,
      video: c.video,
      effects: c.effects,
    });
  });
  const a1Clips: A1TrackItem[] = doc.timeline.a1Clips?.length
    ? doc.timeline.a1Clips.map((c) => {
        if (c.kind === "gap") {
          return { id: c.id, kind: "gap" as const, duration: c.duration ?? 0 };
        }
        return {
          id: c.id,
          assetId: c.assetId!,
          sourcePath: byId.get(c.assetId!)?.path ?? "",
          label: c.label ?? "",
          trimIn: c.trimIn ?? 0,
          trimOut: c.trimOut ?? 0,
          linkedVideoClipId: c.linkedVideoClipId,
          linkState: c.linkState,
          audioGainDb: c.audioGainDb,
          audioMuted: c.audioMuted,
        };
      })
    : [];
  return {
    title: doc.meta.title,
    sequence: doc.sequence,
    assets,
    clips,
    a1Clips,
    a1Solo: doc.timeline.a1Solo,
    transitions: doc.timeline.transitions?.map((t) => ({ ...t })),
  };
}

export function editorSnapshotToOseproj(snapshot: EditorProjectSnapshot): OseprojDocument {
  return {
    schema: OSEPROJ_SCHEMA_ID,
    version: OSEPROJ_VERSION,
    meta: { title: snapshot.title, savedAt: new Date().toISOString() },
    sequence: snapshot.sequence,
    bin: { assets: snapshot.assets.map((a) => ({ ...a })) },
    timeline: {
      clips: snapshot.clips.map((c) => {
        if (isTimelineGap(c)) {
          return { id: c.id, kind: "gap" as const, duration: c.duration };
        }
        const {
          transform,
          color,
          video,
          effects,
          audioLink,
          audioGainDb,
          audioMuted,
          audioTrimIn,
          audioTrimOut,
        } = withClipVideoDefaults(c);
        return {
          id: c.id,
          assetId: c.assetId,
          label: c.label,
          trimIn: c.trimIn,
          trimOut: c.trimOut,
          transform,
          color,
          video,
          ...(audioTrimIn !== undefined ? { audioTrimIn } : {}),
          ...(audioTrimOut !== undefined ? { audioTrimOut } : {}),
          ...(audioLink ? { audioLink } : {}),
          ...(audioGainDb !== undefined ? { audioGainDb } : {}),
          ...(audioMuted !== undefined ? { audioMuted } : {}),
          ...(effects?.length ? { effects } : {}),
        };
      }),
      a1Clips: snapshot.a1Clips.map((c) => {
        if (isTimelineGap(c)) {
          return { id: c.id, kind: "gap" as const, duration: c.duration };
        }
        return {
          id: c.id,
          assetId: c.assetId,
          label: c.label,
          trimIn: c.trimIn,
          trimOut: c.trimOut,
          linkedVideoClipId: c.linkedVideoClipId,
          linkState: c.linkState,
          ...(c.audioGainDb !== undefined ? { audioGainDb: c.audioGainDb } : {}),
          ...(c.audioMuted !== undefined ? { audioMuted: c.audioMuted } : {}),
        };
      }),
      ...(snapshot.a1Solo ? { a1Solo: snapshot.a1Solo } : {}),
      ...(snapshot.transitions?.length
        ? {
            transitions: snapshot.transitions.map((t) => ({
              id: t.id,
              type: t.type,
              leadingClipId: t.leadingClipId,
              trailingClipId: t.trailingClipId,
              durationFrames: t.durationFrames,
            })),
          }
        : {}),
    },
  };
}

export function defaultProjectSnapshot(title = "Untitled Project"): EditorProjectSnapshot {
  return {
    title,
    sequence: { ...DEFAULT_SEQUENCE, id: crypto.randomUUID() },
    assets: [],
    clips: [],
    a1Clips: [],
    transitions: [],
  };
}

export function serializeOseproj(doc: OseprojDocument): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}
