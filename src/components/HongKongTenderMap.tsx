"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker as MapLibreMarker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Box,
  Crosshair,
  ExternalLink,
  Eye,
  Layers,
  Map as MapIcon,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  formatDateShort,
  getClosingCountdown,
  getTenderValueInfo,
} from "@/lib/format";
import {
  HK_MAP_DEFAULT_CENTER,
  HK_MAP_DEFAULT_ZOOM,
  resolveAllTenderPins,
} from "@/lib/hk-geo";
import { STATUS_LABELS, TenderCoordinates, TenderItem } from "@/types/radar";

interface HongKongTenderMapProps {
  tenders: TenderItem[];
  focusedTenderId: string | null;
  onFocusTender: (tenderId: string | null) => void;
  onOpenDetail: (tender: TenderItem) => void;
}

type MapStyleMode = "basemap" | "imagery";

const LANDSD_BASEMAP_TILE =
  "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/basemap/wgs84/{z}/{x}/{y}.png";
const LANDSD_IMAGERY_TILE =
  "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/imagery/wgs84/{z}/{x}/{y}.png";
const LANDSD_LABEL_TC_TILE =
  "https://mapapi.geodata.gov.hk/gs/api/v1.0.0/xyz/label/hk/tc/wgs84/{z}/{x}/{y}.png";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPinColors(tender: TenderItem): { bg: string; border: string; dot: string } {
  if (tender.noticeType === "forecast" || tender.status === "Forecast") {
    return { bg: "#6D28D9", border: "#DDD6FE", dot: "#A78BFA" };
  }
  const countdown = getClosingCountdown(tender.closingDate);
  if (tender.status === "Awarded" || countdown.urgency === "closed") {
    return { bg: "#475569", border: "#CBD5E1", dot: "#94A3B8" };
  }
  if (countdown.urgency === "critical") {
    return { bg: "#BE123C", border: "#FECDD3", dot: "#FB7185" };
  }
  if (countdown.urgency === "warning") {
    return { bg: "#B45309", border: "#FDE68A", dot: "#FBBF24" };
  }
  return { bg: "#0F172A", border: "#BAE6FD", dot: "#38BDF8" };
}

function buildLandsdStyle(styleMode: MapStyleMode) {
  return {
    version: 8 as const,
    sources: {
      landsdBase: {
        type: "raster" as const,
        tiles: [styleMode === "imagery" ? LANDSD_IMAGERY_TILE : LANDSD_BASEMAP_TILE],
        tileSize: 256,
        attribution: "© 香港特別行政區政府地政總署 (LandsD GeoInfo Map)",
      },
      landsdLabels: {
        type: "raster" as const,
        tiles: [LANDSD_LABEL_TC_TILE],
        tileSize: 256,
      },
    },
    layers: [
      {
        id: "landsd-base-layer",
        type: "raster" as const,
        source: "landsdBase",
        minzoom: 9,
        maxzoom: 19,
      },
      {
        id: "landsd-label-layer",
        type: "raster" as const,
        source: "landsdLabels",
        minzoom: 9,
        maxzoom: 19,
      },
    ],
  };
}

/**
 * Web Mercator projection helpers for the pure-HTML non-WebGL fallback map.
 */
function projectToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

interface FallbackMapProps {
  pins: Array<{ tender: TenderItem; coords: TenderCoordinates; lat: number; lng: number }>;
  focusedTenderId: string | null;
  styleMode: MapStyleMode;
  onFocusTender: (id: string) => void;
}

/**
 * Zero-WebGL pure HTML/CSS slippy-tile renderer using official HK LandsD tiles.
 * Automatically activates if a browser lacks WebGL or hardware acceleration.
 */
function LandsdHtmlFallbackMap({
  pins,
  focusedTenderId,
  styleMode,
  onFocusTender,
}: FallbackMapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 760, h: 430 });
  const focusedPin = pins.find((p) => p.tender.id === focusedTenderId) ?? null;
  const [zoom, setZoom] = useState<number>(focusedPin ? 13 : 11);
  const centerLat = focusedPin ? focusedPin.lat : HK_MAP_DEFAULT_CENTER[0];
  const centerLng = focusedPin ? focusedPin.lng : HK_MAP_DEFAULT_CENTER[1];

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        setSize({ w: el.clientWidth, h: el.clientHeight });
      }
    };
    update();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    if (focusedTenderId) {
      setZoom(13);
    } else {
      setZoom(11);
    }
  }, [focusedTenderId]);

  const viewportW = size.w;
  const viewportH = size.h;
  const centerPx = projectToWorldPx(centerLat, centerLng, zoom);
  const topLeftX = centerPx.x - viewportW / 2;
  const topLeftY = centerPx.y - viewportH / 2;

  const minTileX = Math.floor(topLeftX / 256);
  const maxTileX = Math.floor((topLeftX + viewportW) / 256);
  const minTileY = Math.floor(topLeftY / 256);
  const maxTileY = Math.floor((topLeftY + viewportH) / 256);

  const tiles: Array<{ x: number; y: number; left: number; top: number }> = [];
  for (let tx = minTileX; tx <= maxTileX; tx++) {
    for (let ty = minTileY; ty <= maxTileY; ty++) {
      tiles.push({
        x: tx,
        y: ty,
        left: tx * 256 - topLeftX,
        top: ty * 256 - topLeftY,
      });
    }
  }

  const baseTemplate = styleMode === "imagery" ? LANDSD_IMAGERY_TILE : LANDSD_BASEMAP_TILE;

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-slate-200 select-none">
      {/* Official LandsD Tiles */}
      {tiles.map((tile) => {
        const baseUrl = baseTemplate
          .replace("{z}", String(zoom))
          .replace("{x}", String(tile.x))
          .replace("{y}", String(tile.y));
        const labelUrl = LANDSD_LABEL_TC_TILE.replace("{z}", String(zoom))
          .replace("{x}", String(tile.x))
          .replace("{y}", String(tile.y));
        return (
          <div
            key={`${zoom}-${tile.x}-${tile.y}`}
            style={{
              position: "absolute",
              left: `${tile.left}px`,
              top: `${tile.top}px`,
              width: "256px",
              height: "256px",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={baseUrl}
              alt=""
              draggable={false}
              className="h-full w-full max-w-none block"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={labelUrl}
              alt=""
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full max-w-none block"
            />
          </div>
        );
      })}

      {/* Tender Pins */}
      {pins.map(({ tender, lat, lng }) => {
        const pt = projectToWorldPx(lat, lng, zoom);
        const left = pt.x - topLeftX;
        const top = pt.y - topLeftY;
        if (left < -40 || left > viewportW + 40 || top < -40 || top > viewportH + 40) {
          return null;
        }
        const isFocused = tender.id === focusedTenderId;
        const colors = getPinColors(tender);
        return (
          <button
            key={`fb-pin-${tender.id}`}
            type="button"
            onClick={() => onFocusTender(tender.id)}
            style={{
              position: "absolute",
              left: `${left}px`,
              top: `${top}px`,
              transform: `translate(-50%, -50%) ${isFocused ? "scale(1.12)" : "scale(1)"}`,
              backgroundColor: colors.bg,
              borderColor: isFocused ? "#FFFFFF" : colors.border,
              zIndex: isFocused ? 20 : 10,
            }}
            className="inline-flex items-center gap-1 rounded-full border-2 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow-md transition-transform hover:scale-110"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: colors.dot }}
            />
            {tender.department}
          </button>
        );
      })}

      {/* Simple Zoom Controls */}
      <div className="absolute right-3 top-3 z-30 flex flex-col gap-1">
        <button
          type="button"
          aria-label="放大地圖"
          onClick={() => setZoom((z) => Math.min(16, z + 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="縮小地圖"
          onClick={() => setZoom((z) => Math.max(10, z - 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>

      <div className="absolute bottom-2 right-2 z-20 rounded bg-white/85 px-2 py-0.5 text-[10px] text-slate-600 backdrop-blur-sm">
        © 香港特別行政區政府地政總署 (LandsD) · 2D 相容模式
      </div>
    </div>
  );
}

export function HongKongTenderMap({
  tenders,
  focusedTenderId,
  onFocusTender,
  onOpenDetail,
}: HongKongTenderMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Map<string, MapLibreMarker>>(new Map());
  const maplibreglRef = useRef<typeof import("maplibre-gl") | null>(null);

  const [styleMode, setStyleMode] = useState<MapStyleMode>("basemap");
  const [is3D, setIs3D] = useState<boolean>(true);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [useHtmlFallback, setUseHtmlFallback] = useState<boolean>(false);

  const pins = useMemo(() => resolveAllTenderPins(tenders), [tenders]);

  const focusedPin = useMemo(
    () => pins.find((p) => p.tender.id === focusedTenderId) ?? pins[0] ?? null,
    [pins, focusedTenderId]
  );

  // Initialize MapLibre GL JS (Open-Source 3D WebGL Map Engine) with official HK LandsD tiles
  useEffect(() => {
    if (useHtmlFallback) return;
    let cancelled = false;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;

      try {
        const mod = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;

        const maplibregl = (mod.default ?? mod) as typeof import("maplibre-gl");
        maplibreglRef.current = maplibregl;

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: buildLandsdStyle(styleMode),
          center: [HK_MAP_DEFAULT_CENTER[1], HK_MAP_DEFAULT_CENTER[0]],
          zoom: HK_MAP_DEFAULT_ZOOM,
          minZoom: 9.5,
          maxZoom: 18,
          pitch: is3D ? 42 : 0,
          bearing: is3D ? -10 : 0,
        });

        map.addControl(
          new maplibregl.NavigationControl({ visualizePitch: true }),
          "top-right"
        );

        map.on("error", () => {
          // Non-fatal tile warnings are ignored; WebGL context failure handled below
        });

        map.on("load", () => {
          if (!cancelled) {
            setMapReady(true);
          }
        });

        // Mark ready quickly in case load already fired
        mapRef.current = map;
        setMapReady(true);
      } catch {
        if (!cancelled) {
          setUseHtmlFallback(true);
        }
      }
    }

    initMap();

    return () => {
      cancelled = true;
      for (const m of markersRef.current.values()) {
        m.remove();
      }
      markersRef.current.clear();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      setMapReady(false);
    };
    // Only recreate map instance if toggling between WebGL and HTML fallback
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useHtmlFallback]);

  // Switch between LandsD Basemap (Street) and LandsD Aerial Imagery cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || useHtmlFallback) return;
    map.setStyle(buildLandsdStyle(styleMode));
  }, [styleMode, mapReady, useHtmlFallback]);

  // Toggle 3D tilted pitch / 2D top-down perspective smoothly
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || useHtmlFallback) return;
    map.easeTo({
      pitch: is3D ? 45 : 0,
      bearing: is3D ? -12 : 0,
      duration: 500,
    });
  }, [is3D, mapReady, useHtmlFallback]);

  // Sync interactive tender markers on MapLibre GL
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = maplibreglRef.current;
    if (!mapReady || !map || !maplibregl || useHtmlFallback) return;

    for (const m of markersRef.current.values()) {
      m.remove();
    }
    markersRef.current.clear();

    for (const pin of pins) {
      const { tender, coords, lat, lng } = pin;
      const isFocused = tender.id === focusedTenderId;
      const colors = getPinColors(tender);
      const countdown = getClosingCountdown(tender.closingDate);
      const valueInfo = getTenderValueInfo(tender);

      const el = document.createElement("button");
      el.type = "button";
      el.style.cssText = `
        display:inline-flex;
        align-items:center;
        gap:4px;
        padding:${isFocused ? "4px 9px" : "3px 7px"};
        border-radius:9999px;
        background:${colors.bg};
        color:#FFFFFF;
        font-size:${isFocused ? "11px" : "10px"};
        font-weight:700;
        font-family:ui-monospace,SFMono-Regular,monospace;
        border:2px solid ${isFocused ? "#FFFFFF" : colors.border};
        box-shadow:${isFocused ? "0 0 0 4px rgba(14,165,233,0.45), 0 8px 18px rgba(15,23,42,0.35)" : "0 3px 10px rgba(15,23,42,0.28)"};
        cursor:pointer;
        white-space:nowrap;
        z-index:${isFocused ? "20" : "5"};
      `;
      el.innerHTML = `<span style="width:6px;height:6px;border-radius:9999px;background:${colors.dot};display:inline-block;"></span><span>${escapeHtml(tender.department)}</span>`;

      const popupHtml = `
        <div style="min-width:210px;max-width:260px;font-family:system-ui,-apple-system,sans-serif;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="font-family:ui-monospace,monospace;font-size:11px;font-weight:700;color:#0F172A;">${escapeHtml(tender.tenderRef)}</span>
            <span style="font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px;background:#F1F5F9;color:#334155;">${escapeHtml(tender.department)}</span>
          </div>
          <div style="font-size:12px;font-weight:600;line-height:1.35;color:#0F172A;margin-bottom:6px;">
            ${escapeHtml(tender.title)}
          </div>
          <div style="font-size:11px;color:#475569;line-height:1.6;">
            <div style="display:flex;align-items:center;gap:5px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#E11D48" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><span>${escapeHtml(coords.districtZh)}</span></div>
            <div style="display:flex;align-items:center;gap:5px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0284C7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg><span>工程規模：<strong style="color:#0F172A;">${escapeHtml(valueInfo.display)}</strong><span style="color:#64748B;">（${escapeHtml(valueInfo.basisShort)}）</span></span></div>
            <div style="display:flex;align-items:center;gap:5px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><span>${
              tender.noticeType === "forecast"
                ? `暫定招標：${escapeHtml(tender.forecastQuarter ?? "未來 4 季")}（招標預報）`
                : `截標：${escapeHtml(formatDateShort(tender.closingDate))}（${escapeHtml(tender.status === "Awarded" ? "已批出" : countdown.label)}）`
            }</span></div>
          </div>
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 18, closeButton: true }).setHTML(popupHtml);

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onFocusTender(tender.id);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map);

      markersRef.current.set(tender.id, marker);
    }
  }, [mapReady, pins, focusedTenderId, onFocusTender, useHtmlFallback]);

  // Smoothly fly to focused tender site when selected
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !focusedTenderId || useHtmlFallback) return;

    const targetPin = pins.find((p) => p.tender.id === focusedTenderId);
    if (!targetPin) return;

    map.flyTo({
      center: [targetPin.lng, targetPin.lat],
      zoom: 14,
      pitch: is3D ? 48 : 0,
      bearing: is3D ? -12 : 0,
      duration: 750,
    });

    // Open target popup cleanly
    for (const [id, marker] of markersRef.current.entries()) {
      const popup = marker.getPopup();
      if (!popup) continue;
      if (id === focusedTenderId) {
        if (!popup.isOpen()) marker.togglePopup();
      } else if (popup.isOpen()) {
        marker.togglePopup();
      }
    }
  }, [mapReady, focusedTenderId, pins, is3D, useHtmlFallback]);

  const handleResetView = () => {
    onFocusTender(null);
    const map = mapRef.current;
    if (!map || useHtmlFallback) return;
    for (const marker of markersRef.current.values()) {
      const popup = marker.getPopup();
      if (popup && popup.isOpen()) marker.togglePopup();
    }
    map.flyTo({
      center: [HK_MAP_DEFAULT_CENTER[1], HK_MAP_DEFAULT_CENTER[0]],
      zoom: HK_MAP_DEFAULT_ZOOM,
      pitch: is3D ? 42 : 0,
      bearing: is3D ? -10 : 0,
      duration: 600,
    });
  };

  return (
    <section
      id="tender-map"
      aria-label="香港公務招標分佈地圖"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
    >
      {/* Map Header & Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 lg:flex-row lg:items-center lg:justify-between sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MapIcon className="h-4 w-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              香港公務招標地點分佈圖 (地政總署官方地圖 · MapLibre 3D)
            </h2>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
              已自動定位 {pins.length} 份標書
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            採用香港政府地政總署開放圖磚（LandsD）＋開源 MapLibre GL 3D 引擎，右鍵拖曳可旋轉 3D 角度，點擊下方「地圖定位」自動飛往工地
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Basemap vs Aerial Imagery Toggle */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setStyleMode("basemap")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-all ${
                styleMode === "basemap"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="h-3 w-3" />
              地政街道圖
            </button>
            <button
              type="button"
              onClick={() => setStyleMode("imagery")}
              className={`rounded-md px-2.5 py-1 font-medium transition-all ${
                styleMode === "imagery"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              航空衛星圖
            </button>
          </div>

          {/* 3D Tilt Toggle */}
          {!useHtmlFallback && (
            <button
              type="button"
              onClick={() => setIs3D((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                is3D
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              {is3D ? "3D 傾斜視角" : "2D 平面視角"}
            </button>
          )}

          {/* Fallback Mode Toggle (for non-WebGL / restricted browsers) */}
          <button
            type="button"
            onClick={() => setUseHtmlFallback((prev) => !prev)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
            title="如瀏覽器不支援 WebGL，可切換為 2D 純圖磚相容模式"
          >
            {useHtmlFallback ? "切換回 3D WebGL" : "2D 相容模式"}
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            香港全景
          </button>
        </div>
      </div>

      {/* Main Split: Map + Focused Site Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: MapLibre 3D or Zero-WebGL HTML LandsD Map */}
        <div className="relative z-0 isolate h-[380px] w-full bg-slate-200 sm:h-[430px] lg:col-span-8">
          {useHtmlFallback ? (
            <LandsdHtmlFallbackMap
              pins={pins}
              focusedTenderId={focusedTenderId}
              styleMode={styleMode}
              onFocusTender={onFocusTender}
            />
          ) : (
            <>
              <div ref={containerRef} className="h-full w-full" />
              {!mapReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-100/90 text-xs font-medium text-slate-500">
                  正在載入香港地政總署 3D 地圖...
                </div>
              )}
            </>
          )}

          {/* Bottom-Left Compact Legend */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200/80 bg-white/90 px-2.5 py-1 text-[10px] font-medium text-slate-700 shadow-sm backdrop-blur-sm">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-700" />
              緊急 ≤3日
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-600" />
              即將截標
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-900" />
              招標中
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-violet-700" />
              招標預報
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              已截標／批出
            </span>
          </div>
        </div>

        {/* Right: Focused Site Details + Quick Jump List */}
        <div className="flex flex-col border-t border-slate-200/80 bg-slate-50/50 lg:col-span-4 lg:border-l lg:border-t-0">
          {focusedPin ? (
            <div className="border-b border-slate-200/80 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                  <Crosshair className="h-3.5 w-3.5" />
                  目前聚焦工地
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {focusedPin.coords.lat.toFixed(4)}°N, {focusedPin.coords.lng.toFixed(4)}°E
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-bold text-slate-900">
                  {focusedPin.tender.tenderRef}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                  {focusedPin.tender.department} · {focusedPin.tender.departmentNameZh}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    focusedPin.tender.noticeType === "forecast"
                      ? "bg-violet-50 text-violet-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {STATUS_LABELS[focusedPin.tender.status]}
                </span>
              </div>

              <h3 className="mt-1.5 text-sm font-semibold leading-snug text-slate-900">
                {focusedPin.tender.title}
              </h3>

              <div className="mt-2 space-y-1 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                  <span>
                    {focusedPin.tender.location}（自動定位：{focusedPin.coords.districtZh}）
                  </span>
                </div>
                {(() => {
                  const focusedValueInfo = getTenderValueInfo(
                    focusedPin.tender,
                  );
                  return (
                    <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span>
                        工程規模：
                        <strong className="font-semibold text-slate-900">
                          {focusedValueInfo.display}
                        </strong>
                        <span className="text-[11px] text-slate-500">
                          （{focusedValueInfo.basisShort}）
                        </span>
                      </span>
                      <span className="shrink-0">
                        {focusedPin.tender.noticeType === "forecast"
                          ? `暫定：${focusedPin.tender.forecastQuarter ?? "未來 4 季"}`
                          : `截標：${formatDateShort(focusedPin.tender.closingDate)}`}
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenDetail(focusedPin.tender)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <Eye className="h-3.5 w-3.5" />
                  標書詳情
                </button>
                <a
                  href={`https://3d.map.gov.hk/?lng=${focusedPin.coords.lng}&lat=${focusedPin.coords.lat}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100"
                >
                  3d.map.gov.hk
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${focusedPin.coords.lat},${focusedPin.coords.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Google
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="border-b border-slate-200/80 bg-white p-4 text-xs text-slate-500">
              目前篩選條件下沒有可顯示的招標工地。
            </div>
          )}

          {/* Quick Jump Pin List */}
          <div className="max-h-[210px] flex-1 overflow-y-auto p-3 lg:max-h-[225px]">
            <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              快速跳轉各工地位置 ({pins.length})
            </div>
            <div className="space-y-1.5">
              {pins.map(({ tender, coords }) => {
                const isFocused = focusedPin?.tender.id === tender.id;
                const valueInfo = getTenderValueInfo(tender);
                return (
                  <button
                    key={`map-list-${tender.id}`}
                    type="button"
                    onClick={() => onFocusTender(tender.id)}
                    className={`flex w-full items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      isFocused
                        ? "border-sky-300 bg-sky-50/80 text-slate-900"
                        : "border-transparent bg-white hover:border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-slate-800">
                          {tender.tenderRef}
                        </span>
                        <span className="text-[10px] font-medium text-slate-500">
                          {tender.department}
                        </span>
                      </div>
                      <div className="truncate text-xs font-medium text-slate-700">
                        {tender.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">{coords.districtZh}</span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
                        !valueInfo.isDisclosed && !valueInfo.devbGroup
                          ? "text-slate-400"
                          : "text-slate-700"
                      }`}
                    >
                      {valueInfo.compactDisplay}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
