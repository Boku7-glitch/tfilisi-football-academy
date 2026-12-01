'use client';

import React, { useMemo, useRef, useState } from 'react';
import { MapPin, Navigation, CheckCircle, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAcademy } from '../context/AcademyContext';
import AcademyLeafletMap, { type MapLocationPoint } from './AcademyLeafletMap';

const DEFAULT_COORDINATES: Record<string, { lat: number; lng: number }> = {
  vazissubani: { lat: 41.6968, lng: 44.8475 },
  'varketili-105': { lat: 41.6886, lng: 44.8723 },
  'varketili-seselia': { lat: 41.6815, lng: 44.8768 },
  isani: { lat: 41.6742, lng: 44.8412 },
};

export default function LocationsSection() {
  const { language, t } = useLanguage();
  const { locations } = useAcademy();

  const [selectedLocationId, setSelectedLocationId] = useState<string>('vazissubani');
  const [isMapVisible, setIsMapVisible] = useState<boolean>(true);
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);

  const getLocationInfo = (id: string) => {
    const loc = locations.find((l) => l.id === id);
    if (language === 'ka') {
      return {
        name: loc?.name || '',
        address: loc?.address || '',
        description: loc?.description || '',
        pitches: loc?.pitches || '',
      };
    } else {
      if (id === 'vazissubani') {
        return {
          name: 'Vazisubani',
          address: '4th Microdistrict, 1st Quarter',
          description: 'Adjacent to Public School #172',
          pitches: '2 Mini Pitches (7x7 / 9x9)',
        };
      } else if (id === 'varketili-105') {
        return {
          name: 'Varketili',
          address: 'Sukhishvili Street',
          description: 'Adjacent to Public School #105',
          pitches: '2 Mini Pitches (7x7 / 9x9)',
        };
      } else if (id === 'varketili-seselia') {
        return {
          name: 'Varketili',
          address: '26 Seselia Takaishvili St',
          description: 'Multifunctional Community Center',
          pitches: '1 Pitch (9x9)',
        };
      } else if (id === 'isani') {
        return {
          name: 'Isani',
          address: '5 Dekemvri, Manavi Street',
          description: 'Adjacent to Olympic Swimming Complex',
          pitches: '1 Pitch (9x9)',
        };
      }
      return {
        name: loc?.name || '',
        address: loc?.address || '',
        description: loc?.description || '',
        pitches: loc?.pitches || '',
      };
    }
  };

  const mapLocations: MapLocationPoint[] = useMemo(() => {
    return locations.map((loc) => {
      const info = getLocationInfo(loc.id);
      const fallbackCoords = DEFAULT_COORDINATES[loc.id] || {
        lat: 41.6938,
        lng: 44.8515,
      };
      return {
        id: loc.id,
        name: info.name,
        address: info.address,
        description: info.description,
        pitches: info.pitches,
        lat: typeof loc.lat === 'number' ? loc.lat : fallbackCoords.lat,
        lng: typeof loc.lng === 'number' ? loc.lng : fallbackCoords.lng,
      };
    });
  }, [locations, language]);

  const activeLocationId = mapLocations.some((l) => l.id === selectedLocationId)
      ? selectedLocationId
      : mapLocations[0]?.id || 'vazissubani';

  const handleViewOnMap = (id: string) => {
    setSelectedLocationId(id);
    setIsMapVisible(true);
    setTimeout(() => {
      mapWrapperRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
  };

  return (
      <section id="locations-section" className="py-8 sm:py-16 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8">
            <div className="text-[10px] sm:text-xs font-mono font-bold tracking-widest text-blue-600 uppercase mb-1">
              {'// ACADEMY BASES & INFRASTRUCTURE'}
            </div>
            <h2 className="text-xl sm:text-3xl font-black text-[#061325] tracking-tight">
              {t.locations.title}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500 leading-relaxed max-w-2xl mx-auto">
              {t.locations.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {locations.map((loc) => {
              const info = getLocationInfo(loc.id);
              const isSelected = isMapVisible && activeLocationId === loc.id;

              return (
                  <div
                      key={loc.id}
                      className={`bg-white rounded-xl border p-5 shadow-xs transition-all flex flex-col justify-between group ${
                          isSelected
                              ? 'border-blue-600 ring-2 ring-blue-600/15'
                              : 'border-slate-200 hover:border-blue-600'
                      }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3.5">
                        <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center border transition-colors ${
                                isSelected
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-[#061325] text-blue-400 border-slate-800'
                            }`}
                        >
                          <Navigation className="w-5 h-5" />
                        </div>
                        {isSelected && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-200">
                        {language === 'ka' ? 'რუკაზე მონიშნულია' : 'Selected on Map'}
                      </span>
                        )}
                      </div>

                      <h3 className="text-base font-black text-[#061325] mb-1">
                        {info.name}
                      </h3>
                      <p className="text-xs font-bold text-blue-600 flex items-center gap-1.5 mb-3">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span>{info.address}</span>
                      </p>

                      <p className="text-xs text-slate-600 leading-relaxed mb-4">
                        {info.description}
                      </p>

                      <div className="pt-3 border-t border-slate-100 text-xs text-slate-700">
                        <div className="flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="font-semibold">{info.pitches}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100">
                      <button
                          type="button"
                          onClick={() => handleViewOnMap(loc.id)}
                          className={`w-full py-2.5 rounded-lg border text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                              isSelected
                                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                  : 'border-slate-300 text-slate-800 hover:text-white hover:bg-blue-600 hover:border-blue-600'
                          }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{t.locations.viewMap}</span>
                      </button>
                    </div>
                  </div>
              );
            })}
          </div>

          {/* Interactive Academy Leaflet Map */}
          {isMapVisible && mapLocations.length > 0 && (
              <div ref={mapWrapperRef} className="mt-8 sm:mt-10 animate-page-enter">
                <div className="flex justify-end mb-2.5">
                  <button
                      type="button"
                      onClick={() => setIsMapVisible(false)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{language === 'ka' ? 'რუკის დამალვა' : 'Hide Map'}</span>
                  </button>
                </div>

                <AcademyLeafletMap
                    locations={mapLocations}
                    selectedLocationId={activeLocationId}
                    onSelectLocation={setSelectedLocationId}
                    language={language === 'ka' ? 'ka' : 'en'}
                />
              </div>
          )}
        </div>
      </section>
  );
}