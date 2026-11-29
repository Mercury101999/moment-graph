import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { BubbleSize, Graph, Marker } from "../model/types";
import { renderRich } from "../lib/text";
import { useLibrary } from "../state/library";

interface BubblesProps {
  graph: Graph;
  openIds: string[];
  stageWidth: number;
  markerX: (markerId: string) => number | null;
  onFocus: (markerId: string) => void;
  onDragStart: () => void;
  onDrag: (markerId: string, dx: number, dy: number) => void;
  onDragEnd: () => void;
}

export function bubbleWidth(size: BubbleSize, stageWidth: number): number {
  const preferred = size === "s" ? 200 : size === "l" ? 320 : 260;
  return Math.min(preferred, Math.max(160, stageWidth - 16));
}

export function bubbleOrigin(
  index: number,
  count: number,
  stageWidth: number,
  width: number,
  markerX: number | null,
): { left: number; top: number } {
  const gap = 10;
  if (count <= 1) {
    const raw = (markerX ?? stageWidth / 2) - width / 2;
    return { left: clamp(raw, 8, Math.max(8, stageWidth - width - 8)), top: 8 };
  }
  const cols = Math.max(1, Math.floor((stageWidth - 16) / (width + gap)));
  const col = index % cols;
  const row = Math.floor(index / cols);
  return { left: 8 + col * (width + gap), top: 8 + row * 198 };
}

export function laneHeightFor(count: number, stageWidth: number): number {
  if (count <= 0) return 0;
  const width = bubbleWidth("m", stageWidth);
  const cols = Math.max(1, Math.floor((stageWidth - 16) / (width + 10)));
  return 8 + Math.ceil(count / cols) * 198;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function BubbleLayer({ graph, openIds, stageWidth, markerX, onFocus, onDragStart, onDrag, onDragEnd }: BubblesProps) {
  const open = graph.markers.filter((marker) => openIds.includes(marker.id));
  return (
    <>
      {open.map((marker, index) => (
        <BubbleCard
          key={marker.id}
          marker={marker}
          index={index}
          count={open.length}
          stageWidth={stageWidth}
          markerX={markerX(marker.id)}
          onFocus={onFocus}
          onDragStart={onDragStart}
          onDrag={onDrag}
          onDragEnd={onDragEnd}
        />
      ))}
    </>
  );
}

function BubbleCard({
  marker,
  index,
  count,
  stageWidth,
  markerX,
  onFocus,
  onDragStart,
  onDrag,
  onDragEnd,
}: {
  marker: Marker;
  index: number;
  count: number;
  stageWidth: number;
  markerX: number | null;
  onFocus: (markerId: string) => void;
  onDragStart: () => void;
  onDrag: (markerId: string, dx: number, dy: number) => void;
  onDragEnd: () => void;
}) {
  const bubble = marker.bubble;
  const width = bubbleWidth(bubble.size, stageWidth);
  const origin = bubbleOrigin(index, count, stageWidth, width, markerX);
  const left = origin.left + bubble.dx;
  const top = origin.top + bubble.dy;

  return (
    <article
      className="bubble"
      data-testid="bubble"
      data-bubble={marker.id}
      data-shape={bubble.shape}
      data-size={bubble.size}
      style={{
        left,
        top,
        width,
        background: bubble.background,
        borderColor: bubble.border,
        color: bubble.textColor,
        ["--bubble-opacity" as string]: String(bubble.opacity),
      }}
      onClick={(event) => {
        event.stopPropagation();
        onFocus(marker.id);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        const raw = event.target;
        const target = raw instanceof Element ? raw : raw instanceof Node ? raw.parentElement : null;
        if (!target || target.closest("a, button, input, textarea")) return;
        event.stopPropagation();
        const pointerId = event.pointerId;
        try {
          event.currentTarget.setPointerCapture(pointerId);
        } catch {
          /* Tracking still follows the pointer if capture is unavailable. */
        }
        onDragStart();
        const startX = event.clientX;
        const startY = event.clientY;
        const baseDx = bubble.dx;
        const baseDy = bubble.dy;
        let sawPointer = false;
        const move = (ev: Event) => {
          if (ev.type === "pointermove") sawPointer = true;
          if (ev.type === "mousemove" && sawPointer) return;
          const point = ev as PointerEvent;
          if (ev.type === "pointermove" && point.pointerId !== pointerId) return;
          onDrag(marker.id, baseDx + point.clientX - startX, baseDy + point.clientY - startY);
        };
        const up = (ev: Event) => {
          const point = ev as PointerEvent;
          if (ev.type === "pointerup" && point.pointerId !== pointerId) return;
          window.removeEventListener("pointermove", move);
          window.removeEventListener("mousemove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("mouseup", up);
          onDragEnd();
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("mousemove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("mouseup", up);
      }}
    >
      {bubble.shape === "cloud" && (
        <>
          <span className="puff puff-a" />
          <span className="puff puff-b" />
          <span className="puff puff-c" />
        </>
      )}
      <h3>{bubble.title || "Moment"}</h3>
      <div className="bubble-body" dangerouslySetInnerHTML={{ __html: renderRich(bubble.body) }} />
      {bubble.photoIds.length > 0 && (
        <div className="thumbs">
          {bubble.photoIds.map((id) => (
            <Photo key={id} id={id} />
          ))}
        </div>
      )}
    </article>
  );
}

export function Photo({ id }: { id: string }) {
  const library = useLibrary();
  const [url, setUrl] = useState<string | undefined>(() => library.photoUrl(id));
  useLayoutEffect(() => {
    let cancel = false;
    void library.ensurePhotos([id]).then(() => {
      if (!cancel) setUrl(library.photoUrl(id));
    });
    return () => {
      cancel = true;
    };
  }, [id, library]);
  if (!url) return <span className="thumb thumb-missing" />;
  return <img className="thumb" src={url} alt="" />;
}

export interface ConnectorLine {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function useConnectors(stageRef: RefObject<HTMLElement | null>, layoutKey: string): ConnectorLine[] {
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const keyRef = useRef(layoutKey);
  keyRef.current = layoutKey;

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const host = stageRef.current;
      if (!host) return;
      const bounds = host.getBoundingClientRect();
      const next: ConnectorLine[] = [];
      host.querySelectorAll<HTMLElement>("[data-bubble]").forEach((bubble) => {
        const id = bubble.dataset.bubble;
        if (!id) return;
        const anchor = host.querySelector<SVGGraphicsElement>(`[data-marker-anchor="${CSS.escape(id)}"]`);
        if (!anchor) return;
        const bubbleBox = bubble.getBoundingClientRect();
        const anchorBox = anchor.getBoundingClientRect();
        next.push({
          id,
          x1: bubbleBox.left + bubbleBox.width / 2 - bounds.left,
          y1: bubbleBox.bottom - bounds.top,
          x2: anchorBox.left + anchorBox.width / 2 - bounds.left,
          y2: anchorBox.top + anchorBox.height / 2 - bounds.top,
        });
      });
      setLines(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [stageRef, layoutKey]);

  return lines;
}
