import type { ReactNode } from "react";

export type EditorLayoutProps = {
  topBar: ReactNode;
  mediaBin: ReactNode;
  sourceMonitor: ReactNode;
  programMonitor: ReactNode;
  timeline: ReactNode;
  inspector: ReactNode;
  statusBar: ReactNode;
  notices?: ReactNode;
};

export function EditorLayout({
  topBar,
  mediaBin,
  sourceMonitor,
  programMonitor,
  timeline,
  inspector,
  statusBar,
  notices,
}: EditorLayoutProps) {
  return (
    <div className="editor-shell">
      {topBar}
      {notices}
      <div className="editor-shell__grid">
        <div className="editor-shell__media">{mediaBin}</div>
        <div className="editor-shell__center">
          <div className="editor-shell__monitors">
            <div className="editor-shell__source">{sourceMonitor}</div>
            <div className="editor-shell__program">{programMonitor}</div>
          </div>
          <div className="editor-shell__timeline">{timeline}</div>
        </div>
        <div className="editor-shell__inspector">{inspector}</div>
      </div>
      {statusBar}
    </div>
  );
}