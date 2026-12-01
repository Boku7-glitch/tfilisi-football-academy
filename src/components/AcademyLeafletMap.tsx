'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MapPin, ExternalLink, Layers, Crosshair } from 'lucide-react';
import type * as LeafletTypes from 'leaflet';

export interface MapLocationPoint {
    id: string;
    name: string;
    address: string;
    description: string;
    pitches: string;
    lat: number;
    lng: number;
}

interface AcademyLeafletMapProps {
    locations: MapLocationPoint[];
    selectedLocationId: string;
    onSelectLocation: (id: string) => void;
    language: 'ka' | 'en';
}

export default function AcademyLeafletMap({
                                              locations,
                                              selectedLocationId,
                                              onSelectLocation,
                                              language,
                                          }: AcademyLeafletMapProps) {
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<LeafletTypes.Map | null>(null);
    const markersRef = useRef<Record<string, LeafletTypes.Marker>>({});
    const tileLayerRef = useRef<LeafletTypes.TileLayer | null>(null);
    const leafletLibRef = useRef<typeof LeafletTypes | null>(null);

    const [mapStyle, setMapStyle] = useState<'street' | 'satellite'>('street');
    const [isMapReady, setIsMapReady] = useState(false);

    const selectedLocation =
        locations.find((loc) => loc.id === selectedLocationId) || locations[0];

    // Initialize Leaflet on client side only (prevents SSR window errors)
    useEffect(() => {
        let isCancelled = false;

        async function initMap() {
            if (!mapContainerRef.current || mapInstanceRef.current) return;

            const L = await import('leaflet');
            if (isCancelled || !mapContainerRef.current) return;

            leafletLibRef.current = L;

            const initialLoc =
                locations.find((l) => l.id === selectedLocationId) || locations[0];

            const map = L.map(mapContainerRef.current, {
                center: [initialLoc.lat, initialLoc.lng],
                zoom: 16,
                zoomControl: true,
                scrollWheelZoom: true,
            });

            const streetLayer = L.tileLayer(
                'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                {
                    attribution: '&copy; OpenStreetMap contributors',
                    maxZoom: 19,
                }
            );

            streetLayer.addTo(map);
            tileLayerRef.current = streetLayer;
            mapInstanceRef.current = map;
            setIsMapReady(true);
        }

        initMap();

        return () => {
            isCancelled = true;
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
                markersRef.current = {};
                tileLayerRef.current = null;
            }
        };
    }, []);

    // Switch between Street and Satellite tiles
    useEffect(() => {
        const map = mapInstanceRef.current;
        const L = leafletLibRef.current;
        if (!map || !L || !isMapReady) return;

        if (tileLayerRef.current) {
            tileLayerRef.current.remove();
        }

        const nextLayer =
            mapStyle === 'satellite'
                ? L.tileLayer(
                    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                    {
                        attribution: 'Tiles &copy; Esri',
                        maxZoom: 19,
                    }
                )
                : L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                    attribution: '&copy; OpenStreetMap contributors',
                    maxZoom: 19,
                });

        nextLayer.addTo(map);
        tileLayerRef.current = nextLayer;
    }, [mapStyle, isMapReady]);

    // Render / update custom markers for all academy locations
    useEffect(() => {
        const map = mapInstanceRef.current;
        const L = leafletLibRef.current;
        if (!map || !L || !isMapReady) return;

        Object.values(markersRef.current).forEach((m) => m.remove());
        markersRef.current = {};

        locations.forEach((loc) => {
            const isSelected = loc.id === selectedLocationId;

            const customIcon = L.divIcon({
                className: 'academy-custom-pin',
                html: `
          <div style="
            position: relative;
            width: ${isSelected ? '44px' : '34px'};
            height: ${isSelected ? '44px' : '34px'};
            border-radius: 9999px;
            background: ${isSelected ? '#0052ff' : '#061325'};
            border: 3px solid #ffffff;
            box-shadow: 0 8px 20px rgba(0, 82, 255, ${isSelected ? '0.55' : '0.35'});
            display: flex;
            align-items: center;
            justify-content: center;
            color: #ffffff;
            font-weight: 900;
            font-size: ${isSelected ? '14px' : '11px'};
            transition: all 0.2s ease;
          ">
            ⚽
          </div>
        `,
                iconSize: [isSelected ? 44 : 34, isSelected ? 44 : 34],
                iconAnchor: [isSelected ? 22 : 17, isSelected ? 22 : 17],
                popupAnchor: [0, -20],
            });

            const marker = L.marker([loc.lat, loc.lng], { icon: customIcon }).addTo(map);

            marker.bindPopup(`
        <div style="min-width: 190px; padding: 2px;">
          <div style="font-weight: 900; color: #061325; font-size: 14px; margin-bottom: 4px;">
            ${loc.name}
          </div>
          <div style="color: #0052ff; font-weight: 700; font-size: 12px; margin-bottom: 4px;">
            ${loc.address}
          </div>
          <div style="color: #475569; font-size: 11px; line-height: 1.4;">
            ${loc.description}
          </div>
          <div style="margin-top: 6px; padding-top: 6px; border-top: 1px solid #e2e8f0; color: #0f172a; font-weight: 700; font-size: 11px;">
            ${loc.pitches}
          </div>
        </div>
      `);

            marker.on('click', () => {
                onSelectLocation(loc.id);
            });

            markersRef.current[loc.id] = marker;

            if (isSelected) {
                marker.openPopup();
            }
        });
    }, [locations, selectedLocationId, isMapReady, onSelectLocation]);

    // Smoothly fly to selected location
    useEffect(() => {
        const map = mapInstanceRef.current;
        if (!map || !isMapReady || !selectedLocation) return;

        map.flyTo([selectedLocation.lat, selectedLocation.lng], 16, {
            duration: 0.9,
        });

        const activeMarker = markersRef.current[selectedLocation.id];
        if (activeMarker) {
            activeMarker.openPopup();
        }
    }, [selectedLocationId, selectedLocation, isMapReady]);

    const handleRecenter = () => {
        if (!mapInstanceRef.current || !selectedLocation) return;
        mapInstanceRef.current.flyTo([selectedLocation.lat, selectedLocation.lng], 16, {
            duration: 0.7,
        });
    };

    if (!selectedLocation) return null;

    return (
        <div className="bg-white rounded-2xl border-2 border-blue-600/20 shadow-lg overflow-hidden">
            {/* Top Info & Controls Bar */}
            <div className="bg-[#061325] text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                        <MapPin className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-black">
                {selectedLocation.name}
              </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                {selectedLocation.lat.toFixed(4)}, {selectedLocation.lng.toFixed(4)}
              </span>
                        </div>
                        <p className="text-xs text-slate-300">
                            {selectedLocation.address} • {selectedLocation.description}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() =>
                            setMapStyle((prev) => (prev === 'street' ? 'satellite' : 'street'))
                        }
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                        <Layers className="w-3.5 h-3.5 text-blue-400" />
                        <span>
              {mapStyle === 'street'
                  ? language === 'ka'
                      ? 'სატელიტი'
                      : 'Satellite'
                  : language === 'ka'
                      ? 'რუკა'
                      : 'Street'}
            </span>
                    </button>

                    <button
                        type="button"
                        onClick={handleRecenter}
                        title={language === 'ka' ? 'ცენტრირება' : 'Recenter'}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                    >
                        <Crosshair className="w-4 h-4" />
                    </button>

                    <a
                        href={`https://www.google.com/maps/search/?api=1&query=${selectedLocation.lat},${selectedLocation.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                    >
                        <span>{language === 'ka' ? 'ნავიგაცია' : 'Directions'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                </div>
            </div>

            {/* Interactive Leaflet Map Canvas */}
            <div className="relative w-full h-[360px] sm:h-[430px] bg-slate-100">
                <div ref={mapContainerRef} className="w-full h-full" />
            </div>
        </div>
    );
}