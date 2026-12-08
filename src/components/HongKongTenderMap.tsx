"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Box,
  Crosshair,
  ExternalLink,
  Eye,
  Layers,
  Map as MapIcon,
  MapPin,
  Maximize2,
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
  computePolygonBounds,
  getGeoPrecisionMeta,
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

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPinColors(tender: TenderItem): {
  bg: string;
  border: string;
  dot: string;
  siteFill: string;
  siteStroke: string;
} {
  if (tender.noticeType === "forecast" || tender.status === "Forecast") {
    return {
      bg: "#6D28D9",
      border: "#DDD6FE",
      dot: "#A78BFA",
      siteFill: "#8B5CF6",
      siteStroke: "#5B21B6",
    };
  }
  const countdown = getClosingCountdown(tender.closingDate);
  if (tender.status === "Awarded" || countdown.urgency === "closed") {
    return {
      bg: "#475569",
      border: "#CBD5E1",
      dot: "#94A3B8",
      siteFill: "#64748B",
      siteStroke: "#334155",
    };
  }
  if (countdown.urgency === "critical") {
    return {
      bg: "#BE123C",
      border: "#FECDD3",
      dot: "#FB7185",
      siteFill: "#F43F5E",
      siteStroke: "#BE123C",
    };
  }
  if (countdown.urgency === "warning") {
    return {
      bg: "#B45309",
      border: "#FDE68A",
      dot: "#FBBF24",
      siteFill: "#F59E0B",
      siteStroke: "#B45309",
    };
  }
  return {
    bg: "#0F172A",
    border: "#BAE6FD",
    dot: "#38BDF8",
    siteFill: "#F59E0B",
    siteStroke: "#D97706",
  };
}

function precisionBadgeClasses(tone: "emerald" | "sky" | "slate" | "amber"): string {
  switch (tone) {
    case "emerald":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    case "sky":
      return "bg-sky-50 text-sky-700 border-sky-200/80";
    case "amber":
      return "bg-amber-50 text-amber-800 border-amber-200/80";
    case "slate":
    default:
      return "bg-slate-100 text-slate-600 border-slate-200/80";
  }
}

function buildLandsdStyle(
  styleMode: MapStyleMode,
  allSiteAreas: GeoJSON.FeatureCollection = EMPTY_FC,
  focusedSiteArea: GeoJSON.FeatureCollection = EMPTY_FC
): StyleSpecification {
  return {
    version: 8,
    sources: {
      landsdBase: {
        type: "raster",
        tiles: [styleMode === "imagery" ? LANDSD_IMAGERY_TILE : LANDSD_BASEMAP_TILE],
        tileSize: 256,
        attribution: "© 香港特別行政區政府地政總署 (LandsD GeoInfo Map)",
      },
      landsdLabels: {
        type: "raster",
        tiles: [LANDSD_LABEL_TC_TILE],
        tileSize: 256,
      },
      allSiteAreas: {
        type: "geojson",
        data: allSiteAreas,
      },
      focusedSiteArea: {
        type: "geojson",
        data: focusedSiteArea,
      },
    },
    layers: [
      {
        id: "landsd-base-layer",
        type: "raster",
        source: "landsdBase",
        minzoom: 9,
        maxzoom: 19,
      },
      {
        id: "landsd-label-layer",
        type: "raster",
        source: "landsdLabels",
        minzoom: 9,
        maxzoom: 19,
      },
      // Ambient Site Areas for all visible exact-site / corridor tenders
      {
        id: "all-site-areas-fill",
        type: "fill",
        source: "allSiteAreas",
        paint: {
          "fill-color": "#0EA5E9",
          "fill-opacity": 0.15,
        },
      },
      {
        id: "all-site-areas-outline",
        type: "line",
        source: "allSiteAreas",
        paint: {
          "line-color": "#0284C7",
          "line-width": 1.6,
          "line-dasharray": [2.5, 2],
          "line-opacity": 0.8,
        },
      },
      // Focused Site Area — vivid translucent fill, crisp white outer halo, solid perimeter, and subtle 3D prism
      {
        id: "focused-site-area-fill",
        type: "fill",
        source: "focusedSiteArea",
        paint: {
          "fill-color": ["coalesce", ["get", "fillColor"], "#F59E0B"],
          "fill-opacity": 0.28,
        },
      },
      {
        id: "focused-site-area-extrusion",
        type: "fill-extrusion",
        source: "focusedSiteArea",
        paint: {
          "fill-extrusion-color": ["coalesce", ["get", "fillColor"], "#F59E0B"],
          "fill-extrusion-height": ["coalesce", ["get", "extrusionHeight"], 0],
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.16,
        },
      },
      {
        id: "focused-site-area-halo",
        type: "line",
        source: "focusedSiteArea",
        paint: {
          "line-color": "#FFFFFF",
          "line-width": 5.5,
          "line-opacity": 0.92,
        },
      },
      {
        id: "focused-site-area-outline",
        type: "line",
        source: "focusedSiteArea",
        paint: {
          "line-color": ["coalesce", ["get", "strokeColor"], "#D97706"],
          "line-width": 2.8,
          "line-opacity": 1,
        },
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
  showSiteArea: boolean;
  onFocusTender: (id: string) => void;
}

/**
 * Zero-WebGL pure HTML/CSS slippy-tile renderer using official HK LandsD tiles
 * with SVG Site Area polygon highlighting.
 */
function LandsdHtmlFallbackMap({
  pins,
  focusedTenderId,
  styleMode,
  showSiteArea,
  onFocusTender,
}: FallbackMapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 760, h: 430 });
  const focusedPin = pins.find((p) => p.tender.id === focusedTenderId) ?? null;

  const targetZoomForPin = (pin: typeof focusedPin): number => {
    if (!pin) return 11;
    if (pin.coords.precision === "exact_site") {
      return (pin.coords.siteAreaHa ?? 1) > 15 ? 14 : 16;
    }
    if (pin.coords.precision === "corridor") return 13;
    if (pin.coords.precision === "district") return 13;
    return 12;
  };

  const [zoom, setZoom] = useState<number>(() => targetZoomForPin(focusedPin));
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
    setZoom(targetZoomForPin(focusedPin));
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const projectRingToSvgPoints = (ring: Array<[number, number]>): string =>
    ring
      .map(([lng, lat]) => {
        const pt = projectToWorldPx(lat, lng, zoom);
        return `${(pt.x - topLeftX).toFixed(1)},${(pt.y - topLeftY).toFixed(1)}`;
      })
      .join(" ");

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
              className="block h-full w-full max-w-none"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={labelUrl}
              alt=""
              draggable={false}
              className="pointer-events-none absolute inset-0 block h-full w-full max-w-none"
            />
          </div>
        );
      })}

      {/* SVG Site Area Polygons Overlay */}
      {showSiteArea && (
        <svg
          width={viewportW}
          height={viewportH}
          viewBox={`0 0 ${viewportW} ${viewportH}`}
          className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        >
          {pins.map(({ tender, coords }) => {
            if (!coords.sitePolygon || coords.sitePolygon.length < 4) return null;
            const isFocused = tender.id === focusedTenderId;
            if (isFocused) return null;
            const pts = projectRingToSvgPoints(coords.sitePolygon);
            return (
              <polygon
                key={`fb-site-${tender.id}`}
                points={pts}
                fill="#0EA5E9"
                fillOpacity={0.16}
                stroke="#0284C7"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            );
          })}
          {focusedPin?.coords.sitePolygon && focusedPin.coords.sitePolygon.length >= 4 && (() => {
            const colors = getPinColors(focusedPin.tender);
            const pts = projectRingToSvgPoints(focusedPin.coords.sitePolygon);
            return (
              <g>
                <polygon
                  points={pts}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={5.5}
                  strokeOpacity={0.9}
                  strokeLinejoin="round"
                />
                <polygon
                  points={pts}
                  fill={colors.siteFill}
                  fillOpacity={0.3}
                  stroke={colors.siteStroke}
                  strokeWidth={2.6}
                  strokeLinejoin="round"
                />
              </g>
            );
          })()}
        </svg>
      )}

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
              zIndex: isFocused ? 25 : 15,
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
          onClick={() => setZoom((z) => Math.min(17, z + 1))}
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
  const onFocusTenderRef = useRef(onFocusTender);
  onFocusTenderRef.current = onFocusTender;

  const [styleMode, setStyleMode] = useState<MapStyleMode>("basemap");
  const [is3D, setIs3D] = useState<boolean>(true);
  const [showSiteArea, setShowSiteArea] = useState<boolean>(true);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [styleRevision, setStyleRevision] = useState<number>(0);
  const [useHtmlFallback, setUseHtmlFallback] = useState<boolean>(false);

  const pins = useMemo(() => resolveAllTenderPins(tenders), [tenders]);

  const exactSiteCount = useMemo(
    () =>
      pins.filter(
        (p) =>
          p.coords.precision === "exact_site" ||
          p.coords.precision === "corridor"
      ).length,
    [pins]
  );

  const focusedPin = useMemo(
    () => pins.find((p) => p.tender.id === focusedTenderId) ?? pins[0] ?? null,
    [pins, focusedTenderId]
  );

  // Build GeoJSON FeatureCollections for Site Area highlighting
  const siteAreaGeoJson = useMemo(() => {
    if (!showSiteArea) {
      return { all: EMPTY_FC, focused: EMPTY_FC };
    }

    const activeId = focusedPin?.tender.id ?? null;
    const allFeatures: GeoJSON.Feature[] = [];
    const focusedFeatures: GeoJSON.Feature[] = [];

    for (const pin of pins) {
      const poly = pin.coords.sitePolygon;
      if (!poly || poly.length < 4) continue;

      const colors = getPinColors(pin.tender);
      const feature: GeoJSON.Feature = {
        type: "Feature",
        properties: {
          tenderId: pin.tender.id,
          tenderRef: pin.tender.tenderRef,
          siteNameZh: pin.coords.siteNameZh ?? pin.coords.districtZh,
          fillColor: colors.siteFill,
          strokeColor: colors.siteStroke,
          extrusionHeight: is3D ? 16 : 0,
        },
        geometry: {
          type: "Polygon",
          coordinates: [poly],
        },
      };

      if (pin.tender.id === activeId) {
        focusedFeatures.push(feature);
      } else {
        allFeatures.push(feature);
      }
    }

    return {
      all: { type: "FeatureCollection" as const, features: allFeatures },
      focused: { type: "FeatureCollection" as const, features: focusedFeatures },
    };
  }, [pins, focusedPin, showSiteArea, is3D]);

  const siteAreaGeoJsonRef = useRef(siteAreaGeoJson);
  siteAreaGeoJsonRef.current = siteAreaGeoJson;
  const appliedStyleModeRef = useRef<MapStyleMode>(styleMode);

  const syncSiteAreaSources = useCallback(
    (map: MapLibreMap) => {
      try {
        const allSrc = map.getSource("allSiteAreas") as GeoJSONSource | undefined;
        const focusedSrc = map.getSource("focusedSiteArea") as GeoJSONSource | undefined;
        if (allSrc && typeof allSrc.setData === "function") {
          allSrc.setData(siteAreaGeoJson.all);
        }
        if (focusedSrc && typeof focusedSrc.setData === "function") {
          focusedSrc.setData(siteAreaGeoJson.focused);
        }
      } catch {
        // Style might still be loading; style.load listener will re-apply immediately
      }
    },
    [siteAreaGeoJson]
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
        appliedStyleModeRef.current = styleMode;

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: buildLandsdStyle(
            styleMode,
            siteAreaGeoJsonRef.current.all,
            siteAreaGeoJsonRef.current.focused
          ),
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

        map.on("style.load", () => {
          if (!cancelled) {
            setStyleRevision((rev) => rev + 1);
          }
        });

        map.on("load", () => {
          if (!cancelled) {
            setMapReady(true);
            setStyleRevision((rev) => rev + 1);
          }
        });

        // Allow clicking directly on any highlighted Site Area polygon to focus that tender
        map.on("click", "all-site-areas-fill", (e) => {
          const tenderId = e.features?.[0]?.properties?.tenderId;
          if (typeof tenderId === "string" && tenderId) {
            onFocusTenderRef.current(tenderId);
          }
        });
        map.on("mouseenter", "all-site-areas-fill", () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", "all-site-areas-fill", () => {
          map.getCanvas().style.cursor = "";
        });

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

  // Switch between LandsD Basemap (Street) and LandsD Aerial Imagery cleanly while preserving Site Areas
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || useHtmlFallback) return;
    if (appliedStyleModeRef.current === styleMode) return;
    appliedStyleModeRef.current = styleMode;
    map.setStyle(
      buildLandsdStyle(
        styleMode,
        siteAreaGeoJsonRef.current.all,
        siteAreaGeoJsonRef.current.focused
      )
    );
  }, [styleMode, mapReady, useHtmlFallback]);

  // Push latest Site Area GeoJSON data into MapLibre whenever data, focus, toggle, or style changes
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || useHtmlFallback) return;
    syncSiteAreaSources(map);
  }, [mapReady, useHtmlFallback, styleRevision, syncSiteAreaSources]);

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
      const precisionMeta = getGeoPrecisionMeta(coords.precision);
      const hasSitePolygon = Boolean(coords.sitePolygon && coords.sitePolygon.length >= 4);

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
        box-shadow:${isFocused ? "0 0 0 4px rgba(245,158,11,0.45), 0 8px 18px rgba(15,23,42,0.35)" : "0 3px 10px rgba(15,23,42,0.28)"};
        cursor:pointer;
        white-space:nowrap;
        z-index:${isFocused ? "20" : "5"};
      `;
      el.innerHTML = `<span style="width:6px;height:6px;border-radius:9999px;background:${colors.dot};display:inline-block;"></span><span>${escapeHtml(tender.department)}</span>`;

      const areaTagHtml =
        hasSitePolygon && coords.siteAreaHa
          ? `<div style="margin-top:4px;display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:4px;background:#FEF3C7;color:#92400E;font-size:10px;font-weight:600;">已高亮工地範圍 · 約 ${coords.siteAreaHa.toFixed(coords.siteAreaHa < 1 ? 2 : 1)} 公頃</div>`
          : "";

      const popupHtml = `
        <div style="min-width:225px;max-width:275px;font-family:system-ui,-apple-system,sans-serif;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="font-family:ui-monospace,monospace;font-size:11px;font-weight:700;color:#0F172A;">${escapeHtml(tender.tenderRef)}</span>
            <span style="font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px;background:${coords.precision === "exact_site" ? "#ECFDF5" : coords.precision === "corridor" ? "#E0F2FE" : "#F1F5F9"};color:${coords.precision === "exact_site" ? "#047857" : coords.precision === "corridor" ? "#0369A1" : "#334155"};">${escapeHtml(precisionMeta.shortZh)}</span>
          </div>
          <div style="font-size:12px;font-weight:600;line-height:1.35;color:#0F172A;margin-bottom:6px;">
            ${escapeHtml(tender.title)}
          </div>
          <div style="font-size:11px;color:#475569;line-height:1.6;">
            <div style="display:flex;align-items:flex-start;gap:5px;"><svg style="flex-shrink:0;margin-top:2px;" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#E11D48" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg><span>${escapeHtml(coords.siteNameZh ?? coords.districtZh)}</span></div>
            <div style="display:flex;align-items:center;gap:5px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0284C7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg><span>工程規模：<strong style="color:#0F172A;">${escapeHtml(valueInfo.display)}</strong><span style="color:#64748B;">（${escapeHtml(valueInfo.basisShort)}）</span></span></div>
            <div style="display:flex;align-items:center;gap:5px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><span>${
              tender.noticeType === "forecast"
                ? `暫定招標：${escapeHtml(tender.forecastQuarter ?? "未來 4 季")}（招標預報）`
                : `截標：${escapeHtml(formatDateShort(tender.closingDate))}（${escapeHtml(tender.status === "Awarded" ? "已批出" : countdown.label)}）`
            }</span></div>
          </div>
          ${areaTagHtml}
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

  // Smoothly frame the focused Site Area boundary (or fly to exact location) when selected
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !focusedTenderId || useHtmlFallback) return;

    const targetPin = pins.find((p) => p.tender.id === focusedTenderId);
    if (!targetPin) return;

    const poly = targetPin.coords.sitePolygon;
    if (poly && poly.length >= 4) {
      const bounds = computePolygonBounds(poly);
      const maxZoom =
        targetPin.coords.precision === "corridor"
          ? 14.8
          : (targetPin.coords.siteAreaHa ?? 1) > 15
          ? 14.8
          : 16.5;

      map.fitBounds(bounds, {
        padding: { top: 80, bottom: 72, left: 72, right: 72 },
        maxZoom,
        pitch: is3D ? 48 : 0,
        bearing: is3D ? -12 : 0,
        duration: 750,
      });
    } else {
      const targetZoom =
        targetPin.coords.precision === "district" ? 13.5 : 12.4;
      map.flyTo({
        center: [targetPin.lng, targetPin.lat],
        zoom: targetZoom,
        pitch: is3D ? 45 : 0,
        bearing: is3D ? -10 : 0,
        duration: 750,
      });
    }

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

  const focusedPrecision = focusedPin
    ? getGeoPrecisionMeta(focusedPin.coords.precision)
    : null;

  return (
    <section
      id="tender-map"
      aria-label="香港公務招標分佈地圖"
      className="lg-card overflow-hidden rounded-3xl"
    >
      {/* Map Header & Controls */}
      <div className="flex flex-col gap-3 border-b border-white/60 px-5 py-4 lg:flex-row lg:items-center lg:justify-between sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MapIcon className="h-4 w-4 text-sky-600" />
            <h2 className="text-base font-semibold text-slate-900">
              香港公務招標地點分佈圖 (地政總署官方地圖 · MapLibre 3D)
            </h2>
            <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/80 tabular-nums">
              已定位 {pins.length} 份標書
            </span>
            <span className="rounded-full bg-emerald-50/90 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/80 tabular-nums">
              精準工地範圍 {exactSiteCount} 個
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            採用地政總署開放圖磚（LandsD）＋精準工地／工程走廊坐標，點擊任何標書即自動飛往正確工地並高亮工地範圍（Site Area）
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Site Area Highlight Toggle */}
          <button
            type="button"
            onClick={() => setShowSiteArea((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
              showSiteArea
                ? "border-amber-300 bg-amber-50/90 text-amber-800 shadow-sm"
                : "border-slate-200 bg-white/80 text-slate-600 hover:bg-white"
            }`}
            title="在地圖上高亮顯示招標工地範圍或工程走廊多邊形"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            {showSiteArea ? "工地範圍高亮：開" : "工地範圍高亮：關"}
          </button>

          {/* Basemap vs Aerial Imagery Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200/80 bg-white/60 p-0.5 text-xs backdrop-blur-md">
            <button
              type="button"
              onClick={() => setStyleMode("basemap")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition-all ${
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
              className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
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
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                is3D
                  ? "border-sky-600 bg-sky-600 text-white shadow-sm"
                  : "border-slate-200 bg-white/80 text-slate-700 hover:bg-white"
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
            className="rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-white"
            title="如瀏覽器不支援 WebGL，可切換為 2D 純圖磚相容模式"
          >
            {useHtmlFallback ? "切換回 3D WebGL" : "2D 相容模式"}
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            香港全景
          </button>
        </div>
      </div>

      {/* Main Split: Map + Focused Site Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: MapLibre 3D or Zero-WebGL HTML LandsD Map */}
        <div className="relative z-0 isolate h-[400px] w-full bg-slate-200 sm:h-[460px] lg:col-span-8">
          {useHtmlFallback ? (
            <LandsdHtmlFallbackMap
              pins={pins}
              focusedTenderId={focusedTenderId}
              styleMode={styleMode}
              showSiteArea={showSiteArea}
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
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-white/80 bg-white/85 px-2.5 py-1.5 text-[10px] font-medium text-slate-700 shadow-sm backdrop-blur-md">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[3px] border border-amber-600 bg-amber-400/45" />
              工地範圍 (Site Area)
            </span>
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
        <div className="flex flex-col border-t border-white/60 bg-white/45 lg:col-span-4 lg:border-l lg:border-t-0">
          {focusedPin && focusedPrecision ? (
            <div className="border-b border-white/70 bg-white/75 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                  <Crosshair className="h-3.5 w-3.5" />
                  目前聚焦工地
                </span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {focusedPin.coords.lat.toFixed(5)}°N, {focusedPin.coords.lng.toFixed(5)}°E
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
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${precisionBadgeClasses(focusedPrecision.tone)}`}
                >
                  {focusedPrecision.labelZh}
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

              <div className="mt-2 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-start gap-1.5">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                  <span className="leading-snug">
                    {focusedPin.coords.siteNameZh ?? focusedPin.coords.districtZh}
                  </span>
                </div>

                {focusedPin.coords.sitePolygon && focusedPin.coords.sitePolygon.length >= 4 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-200/80 bg-amber-50/90 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      <span className="h-2 w-2 rounded-[2px] border border-amber-600 bg-amber-400/50" />
                      {showSiteArea ? "地圖已高亮工地範圍" : "可開啟工地範圍高亮"}
                      {focusedPin.coords.siteAreaHa
                        ? ` · 約 ${focusedPin.coords.siteAreaHa.toFixed(focusedPin.coords.siteAreaHa < 1 ? 2 : 1)} 公頃`
                        : ""}
                    </span>
                    {focusedPin.coords.geocodedBy === "landsd_api" && (
                      <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">
                        地政 API 定位
                      </span>
                    )}
                  </div>
                )}

                {(() => {
                  const focusedValueInfo = getTenderValueInfo(
                    focusedPin.tender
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
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <Eye className="h-3.5 w-3.5" />
                  標書詳情
                </button>
                <a
                  href={`https://3d.map.gov.hk/?lng=${focusedPin.coords.lng}&lat=${focusedPin.coords.lat}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100"
                >
                  3d.map.gov.hk
                  <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${focusedPin.coords.lat},${focusedPin.coords.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Google
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="border-b border-slate-200/80 bg-white/75 p-4 text-xs text-slate-500">
              目前篩選條件下沒有可顯示的招標工地。
            </div>
          )}

          {/* Quick Jump Pin List */}
          <div className="max-h-[210px] flex-1 overflow-y-auto p-3 lg:max-h-[240px]">
            <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <span>快速跳轉各工地位置 ({pins.length})</span>
              <span className="font-normal text-emerald-700">
                ● 精準工地 {exactSiteCount}
              </span>
            </div>
            <div className="space-y-1.5">
              {pins.map(({ tender, coords }) => {
                const isFocused = focusedPin?.tender.id === tender.id;
                const valueInfo = getTenderValueInfo(tender);
                const hasSiteArea = Boolean(
                  coords.sitePolygon && coords.sitePolygon.length >= 4
                );
                return (
                  <button
                    key={`map-list-${tender.id}`}
                    type="button"
                    onClick={() => onFocusTender(tender.id)}
                    className={`flex w-full items-start justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-all ${
                      isFocused
                        ? "border-sky-300 bg-sky-50/90 text-slate-900 shadow-sm"
                        : "border-white/60 bg-white/70 hover:border-slate-200 hover:bg-white"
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
                        {hasSiteArea && (
                          <span className="rounded bg-emerald-50 px-1 py-0.5 text-[9px] font-semibold text-emerald-700">
                            {coords.precision === "corridor" ? "走廊" : "工地"}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs font-medium text-slate-700">
                        {tender.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">
                          {coords.siteNameZh ?? coords.districtZh}
                        </span>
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
