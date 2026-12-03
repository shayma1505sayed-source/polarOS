import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Car,
  CloudSun,
  Compass,
  Footprints,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Search,
  Sparkles,
  Star,
  TrainFront,
  X,
} from 'lucide-react';
import { useOS } from '../context/OSContext';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const DEFAULT_CENTER = { lat: 64.1466, lng: -21.9426 }; // Reykjavik, Iceland — Arctic home of POLAR OS

type TravelModeKey = 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TRANSIT';

interface PlaceSummary {
  id: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  rating?: number | null;
  userRatingCount?: number | null;
  phone?: string | null;
  businessStatus?: string | null;
  googleMapsUri?: string | null;
  openNowText?: string | null;
}

interface RouteSummary {
  distanceText: string;
  durationText: string;
  travelMode: TravelModeKey;
  destinationName: string;
}

const CATEGORY_CHIPS = [
  { label: 'Restaurants', query: 'Restaurants' },
  { label: 'Cafes', query: 'Coffee shops' },
  { label: 'Hotels', query: 'Hotels' },
  { label: 'Museums', query: 'Museums' },
  { label: 'Parks', query: 'Parks' },
];

const QUICK_CITIES = [
  { label: 'Reykjavik', lat: 64.1466, lng: -21.9426, zoom: 12 },
  { label: 'Dubai', lat: 25.2048, lng: 55.2708, zoom: 12 },
  { label: 'London', lat: 51.5072, lng: -0.1276, zoom: 12 },
  { label: 'Tokyo', lat: 35.6762, lng: 139.6503, zoom: 12 },
  { label: 'New York', lat: 40.7128, lng: -74.006, zoom: 12 },
];

function checkQuotaError(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err || '');
  const upper = msg.toUpperCase();
  if (
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('QUOTA') ||
    msg.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

function toPlaceSummary(place: google.maps.places.Place): PlaceSummary | null {
  const loc = place.location;
  if (!loc) return null;
  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const weekdayHours = place.regularOpeningHours?.weekdayDescriptions;
  const openNowText =
    Array.isArray(weekdayHours) && weekdayHours.length > 0 ? weekdayHours[0] : null;

  return {
    id: place.id || `${lat.toFixed(5)}_${lng.toFixed(5)}`,
    name: place.displayName || 'Selected Place',
    address: place.formattedAddress || 'Address unavailable',
    location: { lat, lng },
    rating: place.rating ?? null,
    userRatingCount: place.userRatingCount ?? null,
    phone: place.nationalPhoneNumber ?? null,
    businessStatus: place.businessStatus ? String(place.businessStatus) : null,
    googleMapsUri: place.googleMapsURI ?? null,
    openNowText,
  };
}

interface PolarMapsInnerProps {
  payload?: Record<string, unknown>;
}

const PolarMapsInner: React.FC<PolarMapsInnerProps> = ({ payload }) => {
  const { openApp, pushNotification, preferences } = useOS();
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const coreLib = useMapsLibrary('core');

  const autocompleteMountRef = useRef<HTMLDivElement | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastInitialPayloadRef = useRef<string>('');

  const [textQuery, setTextQuery] = useState('');
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'satellite' | 'hybrid' | 'terrain'>('roadmap');
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<PlaceSummary | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [searching, setSearching] = useState(false);
  const [routing, setRouting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const clearRoutePolylines = useCallback(() => {
    for (const line of polylinesRef.current) {
      line.setMap(null);
    }
    polylinesRef.current = [];
    setRouteSummary(null);
  }, []);

  useEffect(() => {
    return () => {
      for (const line of polylinesRef.current) {
        line.setMap(null);
      }
      polylinesRef.current = [];
    };
  }, []);

  const searchPlacesByText = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (!trimmed || !placesLib || !map) return;

      setSearching(true);
      setErrorMsg('');
      clearRoutePolylines();

      try {
        const currentCenter = map.getCenter()?.toJSON() || DEFAULT_CENTER;
        const { places: found } = await placesLib.Place.searchByText({
          textQuery: trimmed,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'businessStatus',
            'googleMapsURI',
          ],
          maxResultCount: 8,
          locationBias: currentCenter,
          language: 'en-US',
          region: 'us',
          internalUsageAttributionIds: ATTRIBUTION_IDS,
        });

        const parsed = (found || [])
          .map(toPlaceSummary)
          .filter((p): p is PlaceSummary => p !== null);

        setPlaces(parsed);
        if (parsed.length === 0) {
          setSelectedPlace(null);
          setErrorMsg(`No places found matching "${trimmed}".`);
          return;
        }

        setSelectedPlace(parsed[0]);
        if (parsed.length === 1) {
          map.panTo(parsed[0].location);
          map.setZoom(14);
        } else if (coreLib) {
          const bounds = new coreLib.LatLngBounds();
          for (const p of parsed) {
            bounds.extend(p.location);
          }
          map.fitBounds(bounds, 48);
        } else {
          map.panTo(parsed[0].location);
        }
      } catch (err) {
        checkQuotaError(err);
        setErrorMsg(err instanceof Error ? err.message : 'Place search failed.');
      } finally {
        setSearching(false);
      }
    },
    [clearRoutePolylines, coreLib, map, placesLib]
  );

  // Mount PlaceAutocompleteElement imperatively to avoid JSX property-vs-attribute issues (CF8)
  useEffect(() => {
    if (!placesLib || !map || !autocompleteMountRef.current) return;

    const host = autocompleteMountRef.current;
    host.innerHTML = '';

    const autocompleteEl = new placesLib.PlaceAutocompleteElement({
      requestedLanguage: 'en',
      requestedRegion: 'us',
    });
    autocompleteEl.style.width = '100%';
    autocompleteEl.style.display = 'block';

    const onSelect = async (ev: google.maps.places.PlacePredictionSelectEvent) => {
      try {
        setErrorMsg('');
        clearRoutePolylines();
        const place = ev.placePrediction.toPlace();
        await place.fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'viewport',
            'rating',
            'userRatingCount',
            'nationalPhoneNumber',
            'regularOpeningHours',
            'businessStatus',
            'googleMapsURI',
          ],
        });
        const summary = toPlaceSummary(place);
        if (!summary) return;
        setPlaces([summary]);
        setSelectedPlace(summary);
        setTextQuery(summary.name);

        if (place.viewport) {
          map.fitBounds(place.viewport);
        } else {
          map.panTo(summary.location);
          map.setZoom(15);
        }
      } catch (err) {
        checkQuotaError(err);
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load place details.');
      }
    };

    autocompleteEl.addEventListener('gmp-select', onSelect);
    host.appendChild(autocompleteEl);

    return () => {
      autocompleteEl.removeEventListener('gmp-select', onSelect);
      host.innerHTML = '';
    };
  }, [clearRoutePolylines, map, placesLib]);

  // Handle cross-app launch payloads (initialQuery / initialLatLng)
  useEffect(() => {
    if (!map || !payload) return;
    const key = JSON.stringify(payload);
    if (key === lastInitialPayloadRef.current) return;
    lastInitialPayloadRef.current = key;

    const latLng = payload.initialLatLng as { lat?: number; lon?: number; lng?: number } | undefined;
    const initialQuery = typeof payload.initialQuery === 'string' ? payload.initialQuery.trim() : '';

    if (latLng && typeof latLng.lat === 'number' && typeof (latLng.lng ?? latLng.lon) === 'number') {
      const target = { lat: latLng.lat, lng: (latLng.lng ?? latLng.lon) as number };
      map.panTo(target);
      map.setZoom(12);
    }

    if (initialQuery && placesLib) {
      setTextQuery(initialQuery);
      void searchPlacesByText(initialQuery);
    }
  }, [map, payload, placesLib, searchPlacesByText]);

  const locateMe = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is unavailable in this browser.');
      return;
    }
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(coords);
        if (map) {
          map.panTo(coords);
          map.setZoom(14);
        }
      },
      () => {
        setErrorMsg('Location access denied. Search any city or place directly.');
      }
    );
  };

  const computeDirections = useCallback(
    async (dest: PlaceSummary, mode: TravelModeKey) => {
      if (!routesLib || !map) {
        setErrorMsg('Routes library is still loading. Try again in a moment.');
        return;
      }

      setRouting(true);
      setErrorMsg('');
      clearRoutePolylines();

      const runWithOrigin = async (origin: { lat: number; lng: number }) => {
        try {
          const response = await routesLib.Route.computeRoutes({
            origin,
            destination: dest.location,
            travelMode: mode,
            fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'viewport'],
            internalUsageAttributionIds: ATTRIBUTION_IDS,
          });

          const primaryRoute = response.routes?.[0];
          if (!primaryRoute) {
            setErrorMsg('No route found between origin and destination.');
            return;
          }

          const createdLines = primaryRoute.createPolylines({
            polylineOptions: {
              strokeColor: '#0284c7',
              strokeWeight: 5,
              strokeOpacity: 0.92,
            },
          });

          for (const line of createdLines) {
            line.setMap(map);
          }
          polylinesRef.current = createdLines;

          if (primaryRoute.viewport) {
            map.fitBounds(primaryRoute.viewport, 60);
          }

          const distText =
            primaryRoute.localizedValues?.distance ||
            (primaryRoute.distanceMeters
              ? `${(primaryRoute.distanceMeters / 1000).toFixed(1)} km`
              : '—');
          const durText =
            primaryRoute.localizedValues?.duration ||
            (primaryRoute.durationMillis
              ? `${Math.max(1, Math.round(primaryRoute.durationMillis / 60000))} min`
              : '—');

          setRouteSummary({
            distanceText: distText,
            durationText: durText,
            travelMode: mode,
            destinationName: dest.name,
          });

          pushNotification(
            'maps',
            `Route to ${dest.name}`,
            `${distText} · ${durText} (${mode.toLowerCase()})`
          );
        } catch (err) {
          checkQuotaError(err);
          setErrorMsg(err instanceof Error ? err.message : 'Unable to compute route.');
        } finally {
          setRouting(false);
        }
      };

      if (userLocation) {
        await runWithOrigin(userLocation);
        return;
      }

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setUserLocation(coords);
            void runWithOrigin(coords);
          },
          () => {
            const fallbackOrigin = map.getCenter()?.toJSON() || DEFAULT_CENTER;
            void runWithOrigin(fallbackOrigin);
          },
          { timeout: 4500 }
        );
      } else {
        const fallbackOrigin = map.getCenter()?.toJSON() || DEFAULT_CENTER;
        await runWithOrigin(fallbackOrigin);
      }
    },
    [clearRoutePolylines, map, pushNotification, routesLib, userLocation]
  );

  return (
    <div className="h-full flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Controls Bar */}
      <div className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/90 backdrop-blur-xl space-y-2 z-10">
        <div className="flex flex-wrap items-center gap-2">
          {/* Imperatively Mounted Google PlaceAutocompleteElement */}
          <div className="flex-1 min-w-[210px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
            <div ref={autocompleteMountRef} />
          </div>

          {/* Fallback / Explicit Text Search Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void searchPlacesByText(textQuery);
            }}
            className="flex items-center gap-1.5 flex-1 min-w-[200px]"
          >
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={textQuery}
                onChange={(e) => setTextQuery(e.target.value)}
                placeholder="Search places, landmarks, food..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !textQuery.trim()}
              className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {searching ? 'Searching...' : 'Find'}
            </button>
          </form>

          <button
            type="button"
            onClick={locateMe}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-500/15 border border-slate-200 dark:border-slate-700 cursor-pointer"
            title="Center on My Location"
          >
            <LocateFixed className="w-4 h-4 text-sky-500" />
          </button>

          <select
            value={mapTypeId}
            onChange={(e) =>
              setMapTypeId(e.target.value as 'roadmap' | 'satellite' | 'hybrid' | 'terrain')
            }
            className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
            aria-label="Map layer"
          >
            <option value="roadmap">Roadmap</option>
            <option value="satellite">Satellite</option>
            <option value="hybrid">Hybrid</option>
            <option value="terrain">Terrain</option>
          </select>
        </div>

        {/* Category Chips & Quick Cities */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setTextQuery(chip.query);
                void searchPlacesByText(chip.query);
              }}
              className="px-2.5 py-1 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
          <span className="text-slate-300 dark:text-slate-700 mx-1">|</span>
          {QUICK_CITIES.map((city) => (
            <button
              key={city.label}
              type="button"
              onClick={() => {
                if (!map) return;
                clearRoutePolylines();
                map.panTo({ lat: city.lat, lng: city.lng });
                map.setZoom(city.zoom);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:border-sky-400 border border-transparent text-[11px] font-medium whitespace-nowrap cursor-pointer"
            >
              {city.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Split View: Place Results Sidebar + Interactive Map */}
      <div className="flex-1 min-h-[300px] flex overflow-hidden relative">
        {(places.length > 0 || routeSummary) && (
          <aside className="hidden md:flex flex-col w-72 border-r border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/90 backdrop-blur-xl overflow-y-auto p-3 space-y-3">
            {routeSummary && (
              <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5" />
                    Active Route
                  </span>
                  <button
                    type="button"
                    onClick={clearRoutePolylines}
                    className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="text-sm font-bold">{routeSummary.durationText}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {routeSummary.distanceText} · {routeSummary.travelMode.toLowerCase()} to{' '}
                  {routeSummary.destinationName}
                </div>
              </div>
            )}

            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide px-1">
              Places ({places.length})
            </div>

            <div className="space-y-2">
              {places.map((p) => {
                const active = selectedPlace?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlace(p);
                      map?.panTo(p.location);
                      map?.setZoom(15);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-500 bg-sky-500/10'
                        : 'border-slate-200/80 dark:border-slate-800 hover:border-sky-400'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{p.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {p.address}
                    </div>
                    {typeof p.rating === 'number' && (
                      <div className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>{p.rating.toFixed(1)}</span>
                        {typeof p.userRatingCount === 'number' && (
                          <span className="text-slate-400">({p.userRatingCount})</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Map Canvas Container (Explicit full size to prevent 0x0 collapse CF2) */}
        <div className="flex-1 min-h-[300px] relative">
          <GoogleMap
            style={{ width: '100%', height: '100%' }}
            defaultCenter={DEFAULT_CENTER}
            defaultZoom={12}
            mapId="DEMO_MAP_ID"
            mapTypeId={mapTypeId}
            colorScheme={preferences.theme === 'dark' ? 'DARK' : 'LIGHT'}
            gestureHandling="greedy"
            disableDefaultUI={false}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
          >
            {userLocation && (
              <AdvancedMarker position={userLocation} title="Your Location">
                <Pin background="#0284c7" borderColor="#ffffff" glyphColor="#ffffff" />
              </AdvancedMarker>
            )}

            {places.map((p) => (
              <AdvancedMarker
                key={p.id}
                position={p.location}
                title={p.name}
                onClick={() => setSelectedPlace(p)}
              >
                <Pin
                  background={selectedPlace?.id === p.id ? '#0ea5e9' : '#1e293b'}
                  borderColor="#ffffff"
                  glyphColor="#ffffff"
                />
              </AdvancedMarker>
            ))}

            {selectedPlace && (
              <InfoWindow
                position={selectedPlace.location}
                onCloseClick={() => setSelectedPlace(null)}
              >
                <div className="max-w-[260px] text-slate-900 space-y-2 p-0.5">
                  <div>
                    <div className="font-semibold text-sm flex items-start gap-1.5">
                      <MapPin className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                      <span>{selectedPlace.name}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{selectedPlace.address}</p>
                    {typeof selectedPlace.rating === 'number' && (
                      <div className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>
                          {selectedPlace.rating.toFixed(1)}
                          {selectedPlace.userRatingCount
                            ? ` (${selectedPlace.userRatingCount} reviews)`
                            : ''}
                        </span>
                      </div>
                    )}
                    {selectedPlace.phone && (
                      <div className="text-xs text-slate-600 mt-1 flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        <span>{selectedPlace.phone}</span>
                      </div>
                    )}
                    {selectedPlace.openNowText && (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {selectedPlace.openNowText}
                      </div>
                    )}
                  </div>

                  {/* Travel Mode Selector + Routes API Trigger */}
                  <div className="pt-1.5 border-t border-slate-200 space-y-1.5">
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'DRIVING', Icon: Car, label: 'Drive' },
                          { id: 'WALKING', Icon: Footprints, label: 'Walk' },
                          { id: 'BICYCLING', Icon: Bike, label: 'Bike' },
                          { id: 'TRANSIT', Icon: TrainFront, label: 'Transit' },
                        ] as const
                      ).map(({ id, Icon, label }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setTravelMode(id)}
                          className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-medium flex items-center justify-center gap-1 cursor-pointer ${
                            travelMode === id
                              ? 'bg-sky-500 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => void computeDirections(selectedPlace, travelMode)}
                      disabled={routing}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{routing ? 'Computing Route...' : 'Directions'}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          openApp('ai', {
                            initialPrompt: `Tell me about ${selectedPlace.name} located at ${selectedPlace.address}, including nearby highlights and tips.`,
                          })
                        }
                        className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3 text-sky-600" />
                        <span>Ask AI</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openApp('weather', {
                            initialCity: selectedPlace.name,
                            initialLatLng: {
                              lat: selectedPlace.location.lat,
                              lon: selectedPlace.location.lng,
                            },
                          })
                        }
                        className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <CloudSun className="w-3 h-3 text-sky-600" />
                        <span>Weather</span>
                      </button>
                    </div>
                  </div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </div>
      </div>
    </div>
  );
};

export const PolarMapsApp: React.FC<{ payload?: Record<string, unknown> }> = ({ payload }) => {
  if (!MAPS_API_KEY) {
    return (
      <div className="h-full flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <div className="max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3 shadow-lg">
          <Compass className="w-10 h-10 text-sky-500 mx-auto" />
          <h3 className="font-display text-lg font-bold">Google Maps Key Not Configured</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            POLAR Maps uses Google Maps Platform via <code>VITE_GOOGLE_MAPS_API_KEY</code>. Configure the
            Google Maps secret in AI Studio Settings to activate interactive maps, Places search, and Routes.
          </p>
        </div>
      </div>
    );
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en" region="US" libraries={['places', 'routes', 'marker']}>
      <PolarMapsInner payload={payload} />
    </APIProvider>
  );
};
