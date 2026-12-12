/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Engineer Real Satellite & Cadastral GIS Map
 * Real interactive Leaflet map using Google Hybrid satellite tiles.
 * Supports both single-pin focus and highlighted multi-site work markers
 * strictly filtered to the logged-in Action Worker's own assignments.
 */

import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Layers, Maximize2 } from 'lucide-react';

export interface WorkerMapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  status: 'Pending' | 'Accepted' | 'Due' | 'Under Verification' | 'Completed' | 'Declined';
  address?: string;
  dueDateDisplay?: string;
  mandal?: string;
}

interface EngineerRealSatelliteMapProps {
  lat: number;
  lng: number;
  title: string;
  assetCode?: string;
  mandal?: string;
  onExpand?: () => void;
  heightClass?: string;
  interactive?: boolean;
  markers?: WorkerMapMarker[];
  selectedMarkerId?: string | null;
  onSelectMarker?: (id: string) => void;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const EngineerRealSatelliteMap: React.FC<EngineerRealSatelliteMapProps> = ({
  lat,
  lng,
  title,
  assetCode,
  mandal,
  onExpand,
  heightClass = 'h-56',
  interactive = true,
  markers,
  selectedMarkerId,
  onSelectMarker,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markerInstancesRef = useRef<Record<string, L.Marker>>({});
  const [mapType, setMapType] = useState<'satellite' | 'street'>('satellite');

  const onSelectMarkerRef = useRef(onSelectMarker);
  onSelectMarkerRef.current = onSelectMarker;

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [lat, lng],
      zoom: markers && markers.length > 1 ? 11 : 14,
      minZoom: 7,
      maxZoom: 20,
      zoomControl: false,
      attributionControl: false,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
    });

    const layerGroup = L.layerGroup().addTo(map);
    layerGroupRef.current = layerGroup;
    mapInstanceRef.current = map;

    const t1 = setTimeout(() => map.invalidateSize(), 120);
    const t2 = setTimeout(() => map.invalidateSize(), 420);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Keep map responsive on resize
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const observer = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    });
    observer.observe(mapContainerRef.current);
    return () => observer.disconnect();
  }, []);

  // Base Tile Layer (Google Hybrid Satellite vs Cadastral Street Grid)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current && map.hasLayer(tileLayerRef.current)) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileOptions: L.TileLayerOptions = {
      maxZoom: 20,
      maxNativeZoom: 19,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      keepBuffer: 8,
      updateWhenZooming: false,
      updateWhenIdle: false,
      crossOrigin: true,
    };

    if (mapType === 'satellite') {
      const hybridTile = L.tileLayer(
        'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
        {
          ...tileOptions,
          attribution: 'Google Hybrid Satellite Imagery',
        }
      ).addTo(map);
      tileLayerRef.current = hybridTile;
    } else {
      const streetTile = L.tileLayer(
        'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
        {
          ...tileOptions,
          attribution: 'Google Street & Cadastral Grid',
        }
      ).addTo(map);
      tileLayerRef.current = streetTile;
    }
  }, [mapType]);

  // Render worker-only highlighted markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markerInstancesRef.current = {};

    const hasMarkerArray = Array.isArray(markers);

    if (hasMarkerArray) {
      const activeList = markers.filter(
        (m) =>
          Number.isFinite(m.lat) &&
          Number.isFinite(m.lng) &&
          m.status !== 'Declined'
      );

      if (activeList.length === 0) {
        // Worker has 0 active work locations — center calmly on their district
        map.setView([lat, lng], 11, { animate: true });
        return;
      }

      const boundsPoints: [number, number][] = [];

      activeList.forEach((m) => {
        boundsPoints.push([m.lat, m.lng]);
        const isSelected = selectedMarkerId === m.id;
        const isAccepted = m.status === 'Accepted';
        const isPendingOrDue = m.status === 'Pending' || m.status === 'Due';

        // Highlight active work zone circle around where this worker has work
        if (isAccepted || isPendingOrDue || isSelected) {
          const zoneColor = isAccepted ? '#059669' : isSelected ? '#03045E' : '#d97706';
          const zoneFill = isAccepted ? '#10b981' : isSelected ? '#3b82f6' : '#f59e0b';
          L.circle([m.lat, m.lng], {
            radius: isSelected ? 520 : isAccepted ? 420 : 320,
            color: zoneColor,
            fillColor: zoneFill,
            fillOpacity: isSelected ? 0.24 : 0.18,
            weight: isSelected ? 2.5 : 1.5,
          }).addTo(group);
        }

        const pinColor = isAccepted
          ? '#059669'
          : isPendingOrDue
          ? '#d97706'
          : m.status === 'Completed'
          ? '#0284c7'
          : '#475569';

        const ringColor = isAccepted
          ? 'rgba(16, 185, 129, 0.48)'
          : isPendingOrDue
          ? 'rgba(245, 158, 11, 0.45)'
          : 'rgba(2, 132, 199, 0.28)';

        const pulseAnim =
          isAccepted || isPendingOrDue || isSelected
            ? 'animation: ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;'
            : '';

        const statusBadgeLabel = isAccepted
          ? 'Accepted • Calendar Reminder'
          : m.status;

        const pinSize = isSelected ? 38 : isAccepted ? 34 : 30;
        const innerSize = isSelected ? 24 : isAccepted ? 22 : 18;

        const icon = L.divIcon({
          className: 'worker-highlighted-pin',
          html: `
            <div style="position: relative; width: ${pinSize}px; height: ${pinSize}px; display: flex; align-items: center; justify-content: center;">
              <div style="position: absolute; width: ${pinSize - 2}px; height: ${pinSize - 2}px; border-radius: 50%; background: ${ringColor}; ${pulseAnim}"></div>
              ${
                isSelected
                  ? `<div style="position: absolute; width: ${innerSize + 8}px; height: ${innerSize + 8}px; border-radius: 50%; border: 2px solid #03045E; background: rgba(255,255,255,0.45);"></div>`
                  : ''
              }
              <div style="position: relative; width: ${innerSize}px; height: ${innerSize}px; border-radius: 50%; background: ${pinColor}; border: 2.5px solid #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.45); display: flex; align-items: center; justify-content: center;">
                <div style="width: 6px; height: 6px; border-radius: 50%; background: #ffffff;"></div>
              </div>
            </div>
          `,
          iconSize: [pinSize, pinSize],
          iconAnchor: [pinSize / 2, pinSize / 2],
        });

        const marker = L.marker([m.lat, m.lng], { icon }).addTo(group);
        marker.bindPopup(`
          <div style="font-family: 'Plus Jakarta Sans', sans-serif; padding: 3px; min-width: 175px;">
            <span style="display: inline-block; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 2px 6px; border-radius: 999px; background: ${
              isAccepted ? '#d1fae5' : isPendingOrDue ? '#fef3c7' : '#e0f2fe'
            }; color: ${isAccepted ? '#065f46' : isPendingOrDue ? '#92400e' : '#075985'}; margin-bottom: 4px;">
              ${escapeHtml(statusBadgeLabel)}
            </span>
            <strong style="color: #03045E; font-size: 12px; display: block; line-height: 1.3;">${escapeHtml(m.title)}</strong>
            ${
              m.mandal || m.dueDateDisplay
                ? `<div style="color: #64748b; font-size: 10px; margin-top: 3px;">${escapeHtml(
                    [m.mandal, m.dueDateDisplay ? `Due ${m.dueDateDisplay}` : '']
                      .filter(Boolean)
                      .join(' • ')
                  )}</div>`
                : ''
            }
            <div style="margin-top: 4px; font-family: monospace; font-size: 10px; color: #0077b6;">${m.lat.toFixed(4)}° N, ${m.lng.toFixed(4)}° E</div>
          </div>
        `);

        marker.on('click', () => {
          onSelectMarkerRef.current?.(m.id);
        });

        markerInstancesRef.current[m.id] = marker;
      });

      const selectedItem = selectedMarkerId
        ? activeList.find((m) => m.id === selectedMarkerId)
        : null;

      if (selectedItem) {
        map.setView([selectedItem.lat, selectedItem.lng], 15, { animate: true });
        setTimeout(() => {
          markerInstancesRef.current[selectedItem.id]?.openPopup();
        }, 220);
      } else if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 14, { animate: true });
      } else if (boundsPoints.length > 1) {
        map.fitBounds(L.latLngBounds(boundsPoints), {
          padding: [36, 36],
          maxZoom: 14,
          animate: true,
        });
      }
      return;
    }

    // Legacy single-pin fallback
    const customPinIcon = L.divIcon({
      className: 'custom-engineer-pin',
      html: `
        <div style="position: relative; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center;">
          <div style="position: absolute; width: 28px; height: 28px; border-radius: 50%; background: rgba(0, 180, 216, 0.4); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="position: absolute; width: 20px; height: 20px; border-radius: 50%; background: #0077b6; border: 2.5px solid #ffffff; box-shadow: 0 4px 10px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center;">
            <div style="width: 6px; height: 6px; border-radius: 50%; background: #ffffff;"></div>
          </div>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    const marker = L.marker([lat, lng], { icon: customPinIcon }).addTo(group);
    marker.bindPopup(`
      <div style="font-family: 'Plus Jakarta Sans', sans-serif; padding: 4px; font-size: 11px;">
        <strong style="color: #03045E; font-size: 12px; display: block; margin-bottom: 2px;">${escapeHtml(title)}</strong>
        <span style="color: #64748b; font-size: 10px;">${assetCode ? `Code: ${escapeHtml(assetCode)}` : ''} ${mandal ? `• ${escapeHtml(mandal)}` : ''}</span>
        <div style="margin-top: 4px; font-family: monospace; font-size: 10px; color: #0077b6;">${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E</div>
      </div>
    `);
    map.setView([lat, lng], 15, { animate: true });
  }, [markers, selectedMarkerId, lat, lng, title, assetCode, mandal]);

  const handleFitOrCenter = (e: React.MouseEvent) => {
    e.stopPropagation();
    const map = mapInstanceRef.current;
    if (!map) return;

    if (Array.isArray(markers)) {
      const active = markers.filter((m) => m.status !== 'Declined');
      if (selectedMarkerId) {
        const chosen = active.find((m) => m.id === selectedMarkerId);
        if (chosen) {
          map.setView([chosen.lat, chosen.lng], 15, { animate: true });
          return;
        }
      }
      if (active.length === 1) {
        map.setView([active[0].lat, active[0].lng], 14, { animate: true });
        return;
      }
      if (active.length > 1) {
        map.fitBounds(
          L.latLngBounds(active.map((m) => [m.lat, m.lng] as [number, number])),
          { padding: [36, 36], maxZoom: 14, animate: true }
        );
        return;
      }
    }

    map.setView([lat, lng], 14, { animate: true });
  };

  const toggleLayer = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMapType((prev) => (prev === 'satellite' ? 'street' : 'satellite'));
  };

  const activeMarkers = Array.isArray(markers)
    ? markers.filter((m) => m.status !== 'Declined')
    : [];
  const acceptedCount = activeMarkers.filter((m) => m.status === 'Accepted').length;
  const assignedCount = activeMarkers.filter(
    (m) => m.status === 'Pending' || m.status === 'Due'
  ).length;
  const focusedCoords =
    (selectedMarkerId && activeMarkers.find((m) => m.id === selectedMarkerId)) ||
    activeMarkers[0] ||
    null;
  const displayLat = focusedCoords ? focusedCoords.lat : lat;
  const displayLng = focusedCoords ? focusedCoords.lng : lng;

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-200 shadow-xs group bg-slate-900">
      {/* Leaflet Map Container */}
      <div
        ref={mapContainerRef}
        className={`w-full ${heightClass} z-0 cursor-grab active:cursor-grabbing`}
      />

      {/* Top Left Controls: Basemap Toggle & Re-center */}
      <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleLayer}
          className="bg-black/75 hover:bg-black/90 backdrop-blur-md text-white px-2.5 py-1 rounded-lg text-[10px] font-semibold border border-white/20 shadow-xs flex items-center gap-1 transition-all cursor-pointer"
          title="Toggle Satellite / Street Map"
        >
          <Layers className="w-3 h-3 text-sky-300" />
          <span>{mapType === 'satellite' ? 'Satellite' : 'Street'}</span>
        </button>

        <button
          type="button"
          onClick={handleFitOrCenter}
          className="bg-black/75 hover:bg-black/90 backdrop-blur-md text-white p-1.5 rounded-lg border border-white/20 shadow-xs transition-all cursor-pointer"
          title="Fit Your Work Locations"
        >
          <Crosshair className="w-3 h-3 text-sky-300" />
        </button>
      </div>

      {/* Top Right: Expand Map Button */}
      {onExpand && (
        <div className="absolute top-2.5 right-2.5 z-10">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onExpand();
            }}
            className="bg-black/75 hover:bg-black/90 backdrop-blur-md text-white p-1.5 rounded-lg border border-white/20 shadow-xs transition-all cursor-pointer"
            title="Expand My Work Map"
          >
            <Maximize2 className="w-3 h-3 text-sky-300" />
          </button>
        </div>
      )}

      {/* Bottom Legend & Privacy Overlay */}
      <div className="absolute bottom-2 left-2 right-2 z-10 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
        {Array.isArray(markers) ? (
          <div className="bg-black/75 backdrop-blur-md text-white text-[10px] font-medium px-2.5 py-1 rounded-lg border border-white/20 shadow-xs flex items-center gap-2.5 pointer-events-auto">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Accepted ({acceptedCount})</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>Assigned ({assignedCount})</span>
            </span>
          </div>
        ) : (
          <span className="bg-black/75 backdrop-blur-md text-white text-[10px] font-mono font-semibold px-2.5 py-1 rounded-lg border border-white/20 shadow-xs flex items-center gap-1.5 pointer-events-auto">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {displayLat.toFixed(4)}° N, {displayLng.toFixed(4)}° E
          </span>
        )}

        <span className="bg-[#03045E]/85 backdrop-blur-md text-sky-100 text-[10px] font-semibold px-2 py-0.5 rounded-md border border-sky-300/30">
          Your Work Only
        </span>
      </div>
    </div>
  );
};
