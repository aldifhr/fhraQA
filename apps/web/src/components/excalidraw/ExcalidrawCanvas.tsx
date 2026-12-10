// FILE: ExcalidrawCanvas.tsx
// Purpose: The lazily loaded Excalidraw editing surface. Its CSS and the Excalidraw
//          package stay out of the initial bundle; the view mounts it for one drawing.
// Layer: Excalidraw UI
// Exports: default ExcalidrawCanvas

import "@excalidraw/excalidraw/index.css";

import { Excalidraw } from "@excalidraw/excalidraw";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";
import { useMemo } from "react";

import { toDrawScene, type DrawScene } from "~/excalidraw.logic";

// Excalidraw resolves fonts and locales against this base. Only the bundled Latin fonts
// are served locally (apps/web/public/excalidraw); anything missing falls back to the
// package's default CDN.
if (typeof window !== "undefined") {
  (window as unknown as { EXCALIDRAW_ASSET_PATH?: string }).EXCALIDRAW_ASSET_PATH = "/excalidraw/";
}

const PERSISTED_APP_STATE_KEYS = [
  "viewBackgroundColor",
  "gridSize",
  "theme",
  "currentItemStrokeColor",
  "currentItemBackgroundColor",
  "currentItemFillStyle",
  "currentItemFontFamily",
  "currentItemFontSize",
  "currentItemTextAlign",
  "currentItemStrokeWidth",
  "currentItemStrokeStyle",
  "currentItemRoughness",
  "currentItemOpacity",
  "currentItemArrowType",
  "currentItemRoundness",
] as const satisfies ReadonlyArray<keyof AppState>;

function pickAppState(appState: AppState): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const key of PERSISTED_APP_STATE_KEYS) {
    picked[key] = appState[key];
  }
  return picked;
}

export default function ExcalidrawCanvas({
  initialScene,
  onChange,
}: {
  initialScene: DrawScene;
  onChange: (scene: DrawScene) => void;
}) {
  // The view keys this component by drawing id, so the scene is read once per drawing.
  const initialData = useMemo<ExcalidrawInitialDataState>(
    () =>
      ({
        elements: initialScene.elements as NonNullable<ExcalidrawInitialDataState["elements"]>,
        appState: initialScene.appState as NonNullable<ExcalidrawInitialDataState["appState"]>,
        files: initialScene.files as BinaryFiles,
        scrollToContent: true,
      }) as ExcalidrawInitialDataState,
    [initialScene],
  );

  return (
    <div className="absolute inset-0">
      <Excalidraw
        initialData={initialData}
        onChange={(elements, appState, files) =>
          onChange(toDrawScene({ elements, appState: pickAppState(appState), files }))
        }
      />
    </div>
  );
}
