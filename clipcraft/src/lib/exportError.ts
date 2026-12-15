function basename(path: string): string {
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || path;
}

/** User-facing export failure text from Rust/Tauri invoke errors. */
export function formatExportError(err: unknown): string {
  let raw = err instanceof Error ? err.message : String(err);
  raw = raw.trim();

  raw = raw.replace(/exit status\s+exit status/gi, "exit code");
  raw = raw.replace(
    /ffmpeg exited with status\s+/gi,
    "FFmpeg failed (",
  );
  if (raw.includes("FFmpeg failed (") && !raw.endsWith(")")) {
    raw = `${raw})`;
  }

  const pathInMessage =
    raw.match(/['"]([^'"]+)['"]/)?.[1] ??
    raw.match(/(\/[^\s:,'"]+\.(?:mp4|mov|mkv|m4v))/i)?.[1] ??
    raw.match(/([A-Za-z]:\\[^\s:,'"]+\.(?:mp4|mov|mkv|m4v))/i)?.[1];

  if (/permission denied|eacces|read-only file system/i.test(raw)) {
    if (pathInMessage) {
      return `Export failed: no permission to write "${basename(pathInMessage)}". Pick another folder or fix permissions.`;
    }
    return "Export failed: permission denied. Pick a writable folder or check file permissions.";
  }

  if (/no such file|not find|cannot open/i.test(raw)) {
    if (pathInMessage) {
      return `Export failed: could not access "${basename(pathInMessage)}". Check that the file still exists.`;
    }
    return "Export failed: a source or output file could not be found.";
  }

  if (/another export is already running/i.test(raw)) {
    return "An export is already in progress. Wait for it to finish.";
  }

  if (/trim out later than trim in/i.test(raw)) {
    return "Export failed: fix clip trim so out is later than in.";
  }

  if (/ffmpeg was not found|ffprobe was not found/i.test(raw)) {
    return raw;
  }

  if (/^FFmpeg failed/i.test(raw) || /^Export failed/i.test(raw)) {
    return raw;
  }

  if (/ffmpeg|ffprobe/i.test(raw)) {
    return `Export failed: ${raw}`;
  }

  return raw || "Export failed.";
}