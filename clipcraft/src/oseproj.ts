/** RenderEdit Studio project JSON — `.prj` (see `docs/OSEPROJ.md`). Legacy `.oseproj` uses the same body with schema `clipcraft.oseproj`. */
import type {
  A1AudioEffectStub,
  ClipColor,
  ClipEffectStub,
  ClipTransform,
  ClipVideo,
} from "./clip-schema";
import { A1_EFFECTS_SCHEMA_VERSION } from "./clip-schema";
import { normalizeA1AudioEffects } from "./lib/a1AudioEffects";
import { normalizeClipEffects } from "./lib/clipEffects";
import type { ProgramMonitorFit } from "./lib/sequenceSettings";
import { withClipVideoDefaults } from "./clip-schema";
import { isTimelineGap } from "./lib/timelineTrack";
import {
  DEFAULT_VIDEO_TRACK_FLAGS,
  EMPTY_EXPORT_RANGE,
  type A1TimelineClip,
  type A1TrackItem,
  type ClipAudioLink,
  type MarkerColorId,
  type MediaAsset,
  type SequenceExportRange,
  type SequenceMarker,
  type TimelineTrackItem,
  type TimelineTransition,
  type VideoTrackFlags,
} from "./types";
import { isTransitionType, type TransitionType } from "./lib/transitionCatalog";

export const PRJ_SCHEMA_ID = "renderedit.prj" as const;
/** Legacy on-disk extension `.oseproj`; same JSON shape as `.prj`. */
export const LEGACY_OSEPROJ_SCHEMA_ID = "clipcraft.oseproj" as const;
export const OSEPROJ_SCHEMA_ID = LEGACY_OSEPROJ_SCHEMA_ID;
export const OSEPROJ_VERSION = 1 as const;

export type ProjectSchemaId = typeof PRJ_SCHEMA_ID | typeof LEGACY_OSEPROJ_SCHEMA_ID;

const SUPPORTED_SCHEMAS: ReadonlySet<string> = new Set([PRJ_SCHEMA_ID, LEGACY_OSEPROJ_SCHEMA_ID]);

function assertSupportedSchema(schema: unknown): ProjectSchemaId {
  if (typeof schema !== "string" || !SUPPORTED_SCHEMAS.has(schema)) {
    throw new Error("Unsupported or invalid project file (.prj)");
  }
  return schema as ProjectSchemaId;
}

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
  kind?: "gap" | "text";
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
  speedPercent?: number;
  maintainPitch?: boolean;
  a1Effects?: A1AudioEffectStub[];
  a1EffectsSchema?: number;
  style?: import("./types").TitleClipStyle;
};
export type OseprojTransition = {
  id: string;
  type: TransitionType;
  leadingClipId: string;
  trailingClipId: string;
  durationFrames: number;
};

export type OseprojMarker = {
  id: string;
  time: number;
  name: string;
  color: MarkerColorId;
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
  a1Effects?: A1AudioEffectStub[];
  a1EffectsSchema?: number;
};

function oseprojA1EffectsFields(
  effects: A1AudioEffectStub[] | undefined,
): { a1Effects?: A1AudioEffectStub[]; a1EffectsSchema?: number } {
  const normalized = normalizeA1AudioEffects(effects);
  if (!normalized.length) return {};
  return { a1EffectsSchema: A1_EFFECTS_SCHEMA_VERSION, a1Effects: normalized };
}

export type OseprojDocument = {
  schema: ProjectSchemaId;
  version: typeof OSEPROJ_VERSION;
  meta: OseprojMeta;
  sequence: OseprojSequence;
  bin: { assets: OseprojBinAsset[] };
  timeline: {
    clips: OseprojTimelineClip[];
    v2Clips?: OseprojTimelineClip[];
    v1Hidden?: boolean;
    v2Hidden?: boolean;
    v1Locked?: boolean;
    v2Locked?: boolean;
    a1Clips?: OseprojA1Clip[];
    a1Solo?: boolean;
    transitions?: OseprojTransition[];
    markers?: OseprojMarker[];
    exportIn?: number;
    exportOut?: number;
  };
};
export type EditorProjectSnapshot = {
  title: string;
  sequence: OseprojSequence;
  assets: MediaAsset[];
  clips: TimelineTrackItem[];
  v2Clips: TimelineTrackItem[];
  videoTrackFlags: VideoTrackFlags;
  a1Clips: A1TrackItem[];
  a1Solo?: boolean;
  transitions?: TimelineTransition[];
  markers: SequenceMarker[];
  exportRange: SequenceExportRange;
};

const MARKER_COLORS: ReadonlySet<string> = new Set([
  "green",
  "red",
  "blue",
  "yellow",
  "purple",
  "cyan",
]);

function parseMarker(raw: unknown, index: number): OseprojMarker {
  if (!isRecord(raw)) throw new Error(`timeline.markers[${index}]`);
  const color = asString(raw.color, "color");
  if (!MARKER_COLORS.has(color)) {
    throw new Error(`Invalid marker color on markers[${index}]`);
  }
  return {
    id: asString(raw.id, "id"),
    time: asNumber(raw.time, "time"),
    name: asString(raw.name, "name"),
    color: color as MarkerColorId,
  };
}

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
  if (typeof v !== "string" || !v.length) throw new Error(`Invalid project file: ${field}`);
  return v;
}
function asNumber(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`Invalid project file: ${field}`);
  return v;
}
function asBool(v: unknown, field: string): boolean {
  if (typeof v !== "boolean") throw new Error(`Invalid project file: ${field}`);
  return v;
}

function parseOseprojTimelineClip(
  raw: unknown,
  index: number,
  field: string,
): OseprojTimelineClip {
  if (!isRecord(raw)) throw new Error(`${field}[${index}]`);
  if (raw.kind === "gap") {
    return {
      id: asString(raw.id, "id"),
      kind: "gap" as const,
      duration: asNumber(raw.duration, "duration"),
    };
  }
  if (raw.kind === "text") {
    const style = raw.style as import("./types").TitleClipStyle | undefined;
    if (!style || typeof style.text !== "string") {
      throw new Error(`${field}[${index}]: text clip needs style.text`);
    }
    return {
      id: asString(raw.id, "id"),
      kind: "text" as const,
      label: asString(raw.label ?? "Title", "label"),
      trimIn: raw.trimIn === undefined ? 0 : asNumber(raw.trimIn, "trimIn"),
      trimOut: asNumber(raw.trimOut, "trimOut"),
      style,
    };
  }
  return {
    id: asString(raw.id, "id"),
    assetId: asString(raw.assetId, "assetId"),
    label: asString(raw.label, "label"),
    trimIn: asNumber(raw.trimIn, "trimIn"),
    trimOut: asNumber(raw.trimOut, "trimOut"),
    audioTrimIn:
      raw.audioTrimIn === undefined ? undefined : asNumber(raw.audioTrimIn, "audioTrimIn"),
    audioTrimOut:
      raw.audioTrimOut === undefined ? undefined : asNumber(raw.audioTrimOut, "audioTrimOut"),
    audioLink:
      raw.audioLink === undefined
        ? undefined
        : (asString(raw.audioLink, "audioLink") as ClipAudioLink),
    audioGainDb:
      raw.audioGainDb === undefined ? undefined : asNumber(raw.audioGainDb, "audioGainDb"),
    audioMuted: raw.audioMuted === undefined ? undefined : asBool(raw.audioMuted, "audioMuted"),
    transform: raw.transform as Partial<ClipTransform> | undefined,
    color: raw.color as Partial<ClipColor> | undefined,
    video: raw.video as Partial<ClipVideo> | undefined,
    effects: raw.effects as ClipEffectStub[] | undefined,
    speedPercent:
      raw.speedPercent === undefined ? undefined : asNumber(raw.speedPercent, "speedPercent"),
    maintainPitch:
      raw.maintainPitch === undefined ? undefined : asBool(raw.maintainPitch, "maintainPitch"),
    a1Effects: raw.a1Effects as A1AudioEffectStub[] | undefined,
    a1EffectsSchema:
      raw.a1EffectsSchema === undefined
        ? undefined
        : asNumber(raw.a1EffectsSchema, "a1EffectsSchema"),
  };
}

function mapOseprojClipsToRuntime(
  rows: OseprojTimelineClip[],
  byId: Map<string, MediaAsset>,
): TimelineTrackItem[] {
  return rows.map((c) => {
    if (c.kind === "gap") {
      return { id: c.id, kind: "gap" as const, duration: c.duration ?? 0 };
    }
    if (c.kind === "text") {
      return {
        id: c.id,
        kind: "text" as const,
        label: c.label ?? "Title",
        trimIn: c.trimIn ?? 0,
        trimOut: c.trimOut ?? 3,
        style: c.style!,
      };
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
      effects: normalizeClipEffects(c.effects),
      speedPercent: c.speedPercent,
      maintainPitch: c.maintainPitch,
      ...oseprojA1EffectsFields(c.a1Effects),
    });
  });
}

export function parseOseprojDocument(raw: unknown): OseprojDocument {
  if (!isRecord(raw) || raw.version !== OSEPROJ_VERSION) {
    throw new Error("Unsupported or invalid project file (.prj)");
  }
  const schema = assertSupportedSchema(raw.schema);
  if (!isRecord(raw.meta) || !isRecord(raw.sequence) || !isRecord(raw.bin) || !isRecord(raw.timeline)) {
    throw new Error("Invalid project file: missing sections");
  }
  if (!Array.isArray(raw.bin.assets) || !Array.isArray(raw.timeline.clips)) {
    throw new Error("Invalid project file: assets/clips must be arrays");
  }
  const sequence = raw.sequence;
  const doc: OseprojDocument = {
    schema,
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
      clips: raw.timeline.clips.map((c, i) => parseOseprojTimelineClip(c, i, "timeline.clips")),
      v2Clips: Array.isArray(raw.timeline.v2Clips)
        ? raw.timeline.v2Clips.map((c, i) => parseOseprojTimelineClip(c, i, "timeline.v2Clips"))
        : undefined,
      v1Hidden:
        raw.timeline.v1Hidden === undefined
          ? undefined
          : asBool(raw.timeline.v1Hidden, "timeline.v1Hidden"),
      v2Hidden:
        raw.timeline.v2Hidden === undefined
          ? undefined
          : asBool(raw.timeline.v2Hidden, "timeline.v2Hidden"),
      v1Locked:
        raw.timeline.v1Locked === undefined
          ? undefined
          : asBool(raw.timeline.v1Locked, "timeline.v1Locked"),
      v2Locked:
        raw.timeline.v2Locked === undefined
          ? undefined
          : asBool(raw.timeline.v2Locked, "timeline.v2Locked"),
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
              a1Effects: c.a1Effects as A1AudioEffectStub[] | undefined,
              a1EffectsSchema:
                c.a1EffectsSchema === undefined
                  ? undefined
                  : asNumber(c.a1EffectsSchema, "a1EffectsSchema"),
            };
          })
        : undefined,
      a1Solo:
        raw.timeline.a1Solo === undefined ? undefined : asBool(raw.timeline.a1Solo, "a1Solo"),
      transitions: Array.isArray(raw.timeline.transitions)
        ? raw.timeline.transitions.map((t, i) => {
            if (!isRecord(t)) throw new Error(`timeline.transitions[${i}]`);
            const type = asString(t.type, "type");
            if (!isTransitionType(type)) throw new Error(`Unsupported transition type ${type}`);
            return {
              id: asString(t.id, "id"),
              type,
              leadingClipId: asString(t.leadingClipId, "leadingClipId"),
              trailingClipId: asString(t.trailingClipId, "trailingClipId"),
              durationFrames: asNumber(t.durationFrames, "durationFrames"),
            };
          })
        : undefined,
      markers: Array.isArray(raw.timeline.markers)
        ? raw.timeline.markers.map((m, i) => parseMarker(m, i))
        : undefined,
      exportIn:
        raw.timeline.exportIn === undefined
          ? undefined
          : asNumber(raw.timeline.exportIn, "timeline.exportIn"),
      exportOut:
        raw.timeline.exportOut === undefined
          ? undefined
          : asNumber(raw.timeline.exportOut, "timeline.exportOut"),
    },
  };
  const ids = new Set(doc.bin.assets.map((a) => a.id));
  const validateClipRows = (rows: OseprojTimelineClip[], label: string) => {
    for (const c of rows) {
    if (c.kind === "gap") {
      if ((c.duration ?? 0) <= 0) throw new Error(`Invalid gap duration on ${c.id}`);
      continue;
    }
    if (c.kind === "text") {
      if ((c.trimOut ?? 0) <= (c.trimIn ?? 0)) throw new Error(`Invalid text duration on ${c.id}`);
      continue;
    }
    if (!c.assetId || !ids.has(c.assetId)) {
        throw new Error(`Unknown assetId ${c.assetId} on ${label}`);
      }
      if ((c.trimOut ?? 0) <= (c.trimIn ?? 0)) throw new Error(`Invalid trim on ${c.id}`);
    }
  };
  validateClipRows(doc.timeline.clips, "V1");
  if (doc.timeline.v2Clips?.length) validateClipRows(doc.timeline.v2Clips, "V2");
  return doc;
}

export function oseprojToEditorSnapshot(doc: OseprojDocument): EditorProjectSnapshot {
  const assets = doc.bin.assets.map((a) => ({ ...a }));
  const byId = new Map(assets.map((a) => [a.id, a]));
  const clips = mapOseprojClipsToRuntime(doc.timeline.clips, byId);
  const v2Clips = doc.timeline.v2Clips?.length
    ? mapOseprojClipsToRuntime(doc.timeline.v2Clips, byId)
    : [];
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
          ...oseprojA1EffectsFields(c.a1Effects),
        };
      })
    : [];
  return {
    title: doc.meta.title,
    sequence: doc.sequence,
    assets,
    clips,
    v2Clips,
    videoTrackFlags: {
      v1Hidden: doc.timeline.v1Hidden ?? false,
      v2Hidden: doc.timeline.v2Hidden ?? false,
      v1Locked: doc.timeline.v1Locked ?? false,
      v2Locked: doc.timeline.v2Locked ?? false,
    },
    a1Clips,
    a1Solo: doc.timeline.a1Solo,
    transitions: doc.timeline.transitions?.map((t) => ({ ...t })),
    markers: doc.timeline.markers?.map((m) => ({ ...m })) ?? [],
    exportRange: {
      exportIn: doc.timeline.exportIn ?? null,
      exportOut: doc.timeline.exportOut ?? null,
    },
  };
}

function runtimeClipToOseproj(c: TimelineTrackItem): OseprojTimelineClip {
  if (isTimelineGap(c)) {
    return { id: c.id, kind: "gap" as const, duration: c.duration };
  }
  if ("kind" in c && c.kind === "text") {
    return {
      id: c.id,
      kind: "text" as const,
      label: c.label,
      trimIn: c.trimIn,
      trimOut: c.trimOut,
      style: c.style,
    };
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
    ...(c.speedPercent !== undefined ? { speedPercent: c.speedPercent } : {}),
    ...(c.maintainPitch !== undefined ? { maintainPitch: c.maintainPitch } : {}),
    ...oseprojA1EffectsFields(c.a1Effects),
  };
}

export function editorSnapshotToOseproj(snapshot: EditorProjectSnapshot): OseprojDocument {
  const flags = snapshot.videoTrackFlags;
  return {
    schema: PRJ_SCHEMA_ID,
    version: OSEPROJ_VERSION,
    meta: { title: snapshot.title, savedAt: new Date().toISOString() },
    sequence: snapshot.sequence,
    bin: { assets: snapshot.assets.map((a) => ({ ...a })) },
    timeline: {
      clips: snapshot.clips.map(runtimeClipToOseproj),
      ...(snapshot.v2Clips.length ? { v2Clips: snapshot.v2Clips.map(runtimeClipToOseproj) } : {}),
      ...(flags.v1Hidden ? { v1Hidden: true } : {}),
      ...(flags.v2Hidden ? { v2Hidden: true } : {}),
      ...(flags.v1Locked ? { v1Locked: true } : {}),
      ...(flags.v2Locked ? { v2Locked: true } : {}),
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
          ...oseprojA1EffectsFields(c.a1Effects),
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
      ...(snapshot.markers.length
        ? {
            markers: snapshot.markers.map((m) => ({
              id: m.id,
              time: m.time,
              name: m.name,
              color: m.color,
            })),
          }
        : {}),
      ...(snapshot.exportRange.exportIn != null
        ? { exportIn: snapshot.exportRange.exportIn }
        : {}),
      ...(snapshot.exportRange.exportOut != null
        ? { exportOut: snapshot.exportRange.exportOut }
        : {}),
    },
  };
}

export function defaultProjectSnapshot(title = "Untitled"): EditorProjectSnapshot {
  return {
    title,
    sequence: { ...DEFAULT_SEQUENCE, id: crypto.randomUUID() },
    assets: [],
    clips: [],
    v2Clips: [],
    videoTrackFlags: { ...DEFAULT_VIDEO_TRACK_FLAGS },
    a1Clips: [],
    transitions: [],
    markers: [],
    exportRange: { ...EMPTY_EXPORT_RANGE },
  };
}

export function serializeOseproj(doc: OseprojDocument): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}
