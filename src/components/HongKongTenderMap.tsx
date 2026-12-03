"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type * as LeafletNS from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Crosshair,
  ExternalLink,
  Eye,
  Map as MapIcon,
  MapPin,
  RotateCcw,
} from "lucide-react";
import {
  formatDateShort,
  formatHKDMillions,
  getClosingCountdown,
} from "@/lib/format";
import {
  HK_MAP_DEFAULT_CENTER,
  HK_MAP_DEFAULT_ZOOM,
  resolveAllTenderPins,
} from "@/lib/hk-geo";
import { STATUS_LABELS, TenderItem } from "@/types/radar";

interface HongKongTenderMapProps {
  tenders: TenderItem[];
  focusedTenderId: string | null;
  onFocusTender: (tenderId: string | null) => void;
  onOpenDetail: (tender: TenderItem) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPinColors(tender: TenderItem): { bg: string; border: string; dot: string } {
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

export function HongKongTenderMap({
  tenders,
  focusedTenderId,
  onFocusTender,
  onOpenDetail,
}: HongKongTenderMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const markersLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, LeafletNS.Marker>>(new Map());
  const [mapReady, setMapReady] = useState(false);

  const pins = useMemo(() => resolveAllTenderPins(tenders), [tenders]);

  const focusedPin = useMemo(
    () => pins.find((p) => p.tender.id === focusedTenderId) ?? pins[0] ?? null,
    [pins, focusedTenderId]
  );

  // Initialize Leaflet map once on client mount
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const leafletModule = (await import("leaflet")) as typeof LeafletNS & {
        default?: typeof LeafletNS;
      };
      if (cancelled || !containerRef.current) return;

      const L: typeof LeafletNS = leafletModule.default ?? leafletModule;
      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: HK_MAP_DEFAULT_CENTER,
        zoom: HK_MAP_DEFAULT_ZOOM,
        minZoom: 10,
        maxZoom: 17,
        scrollWheelZoom: false,
      });

      L.tileLayer(
        "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
          subdomains: "abcd",
          maxZoom: 18,
        }
      ).addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      mapRef.current = map;
      markersLayerRef.current = layerGroup;
      setMapReady(true);
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersLayerRef.current = null;
      markersByIdRef.current.clear();
      setMapReady(false);
    };
  }, []);

  // Re-render markers whenever filtered tenders or focused pin changes
  useEffect(() => {
    const L = leafletRef.current;
    const layer = markersLayerRef.current;
    if (!mapReady || !L || !layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();

    for (const pin of pins) {
      const { tender, coords, lat, lng } = pin;
      const isFocused = tender.id === focusedTenderId;
      const colors = getPinColors(tender);
      const countdown = getClosingCountdown(tender.closingDate);

      const iconHtml = `
        <div style="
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
          letter-spacing:0.01em;
          border:2px solid ${isFocused ? "#FFFFFF" : colors.border};
          box-shadow:${isFocused ? "0 0 0 4px rgba(14,165,233,0.45), 0 8px 18px rgba(15,23,42,0.35)" : "0 3px 10px rgba(15,23,42,0.28)"};
          transform:${isFocused ? "scale(1.12)" : "scale(1)"};
          white-space:nowrap;
          transition:transform 150ms ease;
        ">
          <span style="width:6px;height:6px;border-radius:9999px;background:${colors.dot};display:inline-block;"></span>
          <span>${escapeHtml(tender.department)}</span>
        </div>
      `;

      const icon = L.divIcon({
        className: "hk-qs-tender-pin",
        html: iconHtml,
        iconSize: [74, 28],
        iconAnchor: [37, 14],
        popupAnchor: [0, -16],
      });

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: isFocused ? 500 : 0,
      });

      const popupHtml = `
        <div style="min-width:210px;max-width:260px;font-family:system-ui,-apple-system,sans-serif;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span style="font-family:ui-monospace,monospace;font-size:11px;font-weight:700;color:#0F172A;">${escapeHtml(tender.tenderRef)}</span>
            <span style="font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px;background:#F1F5F9;color:#334155;">${escapeHtml(tender.department)}</span>
          </div>
          <div style="font-size:12px;font-weight:600;line-height:1.35;color:#0F172A;margin-bottom:6px;">
            ${escapeHtml(tender.title)}
          </div>
          <div style="font-size:11px;color:#475569;line-height:1.5;">
            <div>📍 ${escapeHtml(coords.districtZh)}</div>
            <div>💰 估計金額：<strong>${escapeHtml(formatHKDMillions(tender.estimatedValueHKD))}</strong></div>
            <div>⏰ 截標：${escapeHtml(formatDateShort(tender.closingDate))}（${escapeHtml(tender.status === "Awarded" ? "已批出" : countdown.label)}）</div>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, { closeButton: true, autoPan: true });
      marker.on("click", () => {
        onFocusTender(tender.id);
      });

      marker.addTo(layer);
      markersByIdRef.current.set(tender.id, marker);
    }
  }, [mapReady, pins, focusedTenderId, onFocusTender]);

  // Smoothly fly to focused tender pin whenever user clicks a tender in the table or sidebar
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !focusedTenderId) return;

    const targetPin = pins.find((p) => p.tender.id === focusedTenderId);
    if (!targetPin) return;

    map.flyTo([targetPin.lat, targetPin.lng], 14, {
      duration: 0.65,
    });

    const marker = markersByIdRef.current.get(focusedTenderId);
    if (marker) {
      marker.openPopup();
    }
  }, [mapReady, focusedTenderId, pins]);

  const handleResetView = () => {
    onFocusTender(null);
    const map = mapRef.current;
    if (!map) return;
    map.closePopup();
    map.flyTo(HK_MAP_DEFAULT_CENTER, HK_MAP_DEFAULT_ZOOM, { duration: 0.55 });
  };

  return (
    <section
      id="tender-map"
      aria-label="香港公務招標分佈地圖"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden"
    >
      {/* Map Header Bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MapIcon className="h-4 w-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">
              香港公務招標地點分佈圖 (HK Public Works Site Map)
            </h2>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
              已自動定位 {pins.length} 份標書
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            點擊地圖標記或下方列表的「地圖定位」，地圖會自動飛往該工程工地並顯示詳細資料
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-700" />
              緊急 (≤3日)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
              即將截標
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-900" />
              招標中
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
              已截標／批出
            </span>
          </div>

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

      {/* Main Split: Interactive Map + Focused Site Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Interactive Leaflet Hong Kong Map (isolated z-0 stacking context) */}
        <div className="relative z-0 isolate h-[380px] w-full bg-slate-100 sm:h-[430px] lg:col-span-8">
          <div ref={containerRef} className="h-full w-full" />
          {!mapReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-100/90 text-xs font-medium text-slate-500">
              正在載入香港工程地圖...
            </div>
          )}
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
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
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
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span>
                    估計金額：
                    <strong className="font-semibold text-slate-900">
                      {formatHKDMillions(focusedPin.tender.estimatedValueHKD)}
                    </strong>
                  </span>
                  <span>截標：{formatDateShort(focusedPin.tender.closingDate)}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDetail(focusedPin.tender)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                >
                  <Eye className="h-3.5 w-3.5" />
                  檢視標書詳情
                </button>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${focusedPin.coords.lat},${focusedPin.coords.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Google Maps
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
          <div className="flex-1 overflow-y-auto p-3 max-h-[210px] lg:max-h-[225px]">
            <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              快速跳轉各工地位置 ({pins.length})
            </div>
            <div className="space-y-1.5">
              {pins.map(({ tender, coords }) => {
                const isFocused = focusedPin?.tender.id === tender.id;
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
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                      {formatHKDMillions(tender.estimatedValueHKD)}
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
