"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { io, Socket } from "socket.io-client";
import Cookies from "js-cookie";
import {
  GoogleMap,
  Marker,
  OverlayView,
  Polyline,
  useJsApiLoader,
} from "@react-google-maps/api";
import { getApiBaseUrl } from "@/core/lib/api-client";

interface RouteStop {
  name: string;
  distanceFromStart: number;
  location: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
}

interface RouteMetadata {
  routeId: string;
  routeName: string;
  startTerminal: string;
  endTerminal: string;
  stops: RouteStop[];
  path: {
    type: "LineString";
    coordinates: [number, number][]; // [lng, lat]
  };
}

interface BusLocation {
  driverId: string;
  busNumber: string | null;
  routeId: string;
  latitude: number;
  longitude: number;
  speed: number;
  heading: number;
  status?: string;
  isActive?: boolean;
}

interface BusMarkerState {
  current: { lat: number; lng: number };
  heading: number;
  speed: number;
  busNumber: string;
  lastUpdate: number;
}

const DARK_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#0f172a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0f172a" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#94a3b8" }] },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#1e293b" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#020617" }],
  },
];

export default function PublicLiveTrackingPage() {
  const params = useParams();
  const routeId = String(params?.routeId || "").trim();

  const [routeData, setRouteData] = useState<RouteMetadata | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [buses, setBuses] = useState<Map<string, BusMarkerState>>(new Map());
  const [connectionStatus, setConnectionStatus] = useState<
    "connecting" | "connected" | "disconnected"
  >("connecting");
  const [lastUpdateTime, setLastUpdateTime] = useState<string | null>(null);
  const [mapRef, setMapRef] = useState<google.maps.Map | null>(null);

  const socketRef = useRef<Socket | null>(null);

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "",
  });

  // Load route geometry & stop coordinates dynamically
  useEffect(() => {
    if (!routeId) return;
    let cancelled = false;
    const apiBase = getApiBaseUrl();

    fetch(`${apiBase}/routes/${encodeURIComponent(routeId)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Route ${routeId} not found`);
        }
        return res.json();
      })
      .then((data: RouteMetadata) => {
        if (!cancelled) {
          setRouteData(data);
          setRouteError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRouteError(
            err instanceof Error ? err.message : "Unable to load route metadata",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routeId]);

  const polylinePath = useMemo(() => {
    if (!routeData?.path?.coordinates) return [];
    return routeData.path.coordinates.map(([lng, lat]) => ({ lat, lng }));
  }, [routeData]);

  // Fit Google Map bounds dynamically when route or map initializes
  useEffect(() => {
    if (!isLoaded || !mapRef) return;

    const bounds = new google.maps.LatLngBounds();
    let hasPoints = false;

    for (const pt of polylinePath) {
      bounds.extend(pt);
      hasPoints = true;
    }
    for (const stop of routeData?.stops || []) {
      const [lng, lat] = stop.location.coordinates;
      bounds.extend({ lat, lng });
      hasPoints = true;
    }
    buses.forEach((bus) => {
      bounds.extend(bus.current);
      hasPoints = true;
    });

    if (hasPoints) {
      mapRef.fitBounds(bounds, 48);
    }
  }, [isLoaded, mapRef, polylinePath, routeData, buses]);

  // Subscribe to Socket.io /tracking live telemetry
  useEffect(() => {
    if (!routeId) return;

    const apiBase = getApiBaseUrl();
    const token = Cookies.get("transit_token");
    const socket: Socket = io(`${apiBase}/tracking`, {
      auth: token ? { token } : undefined,
      transports: ["websocket", "polling"],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnectionStatus("connected");
      socket.emit("join_route", { routeId });
    });

    socket.on("disconnect", () => {
      setConnectionStatus("disconnected");
    });

    socket.on("connect_error", () => {
      setConnectionStatus("disconnected");
    });

    socket.on("bus_moved", (data: BusLocation) => {
      const { driverId, latitude, longitude, heading, speed, busNumber, status, isActive } = data;
      const inactive = isActive === false || status === "INACTIVE" || status === "OFFLINE";

      if (inactive) {
        setBuses((prev) => {
          const next = new Map(prev);
          next.delete(driverId);
          return next;
        });
        return;
      }

      setBuses((prev) => {
        const next = new Map(prev);
        next.set(driverId, {
          current: { lat: latitude, lng: longitude },
          heading: Number(heading ?? 0),
          speed: Number(speed ?? 0),
          busNumber: busNumber || `Bus ${driverId.slice(-4)}`,
          lastUpdate: Date.now(),
        });
        return next;
      });
      setLastUpdateTime(new Date().toLocaleTimeString());
    });

    return () => {
      socket.disconnect();
    };
  }, [routeId]);

  const busArray = Array.from(buses.entries());
  const defaultCenter = useMemo(() => {
    if (polylinePath.length > 0) return polylinePath[0];
    return { lat: 7.2906, lng: 80.6337 };
  }, [polylinePath]);

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex flex-col font-sans">
      <header className="relative z-10 px-6 py-4 border-b border-white/5 flex items-center justify-between bg-[#0d0d14]/80 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
            <svg className="h-4 w-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-bold text-white">
              {routeData ? `${routeData.routeName} (Route ${routeData.routeId})` : "Live Fleet Tracking"}
            </h1>
            <p className="text-[11px] text-white/50">
              {routeData
                ? `${routeData.startTerminal} → ${routeData.endTerminal}`
                : routeError || `Route ${routeId}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors ${
              connectionStatus === "connected"
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                : connectionStatus === "connecting"
                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                : "bg-red-500/10 text-red-400 border border-red-500/20"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connectionStatus === "connected"
                  ? "bg-emerald-400 animate-pulse"
                  : connectionStatus === "connecting"
                  ? "bg-amber-400 animate-pulse"
                  : "bg-red-400"
              }`}
            />
            {connectionStatus === "connected"
              ? "Live"
              : connectionStatus === "connecting"
              ? "Connecting…"
              : "Disconnected"}
          </div>

          <div className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-white/60">
            {busArray.length} Active {busArray.length === 1 ? "Bus" : "Buses"}
          </div>
        </div>
      </header>

      <div className="flex-1 relative overflow-hidden">
        {loadError ? (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-red-400">
            Failed to load Google Maps. Check NEXT_PUBLIC_GOOGLE_MAPS_API_KEY.
          </div>
        ) : !isLoaded ? (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-white/60">
            Loading live route map…
          </div>
        ) : (
          <GoogleMap
            mapContainerStyle={{ width: "100%", height: "calc(100vh - 69px)" }}
            center={defaultCenter}
            zoom={12}
            onLoad={(map) => setMapRef(map)}
            options={{
              styles: DARK_MAP_STYLES,
              disableDefaultUI: false,
              streetViewControl: false,
              mapTypeControl: false,
            }}
          >
            {polylinePath.length > 0 && (
              <Polyline
                path={polylinePath}
                options={{
                  strokeColor: "#10B981",
                  strokeOpacity: 0.9,
                  strokeWeight: 4,
                }}
              />
            )}

            {(routeData?.stops || []).map((stop, index) => {
              const [lng, lat] = stop.location.coordinates;
              return (
                <Marker
                  key={`${stop.name}-${index}`}
                  position={{ lat, lng }}
                  title={`${stop.name} (${stop.distanceFromStart} km)`}
                  label={{
                    text: stop.name,
                    color: "#e2e8f0",
                    fontSize: "11px",
                    fontWeight: "600",
                  }}
                />
              );
            })}

            {busArray.map(([driverId, bus]) => (
              <OverlayView
                key={driverId}
                position={bus.current}
                mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
              >
                <div className="-translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 pointer-events-none">
                  <div className="bg-black/85 border border-emerald-500/40 text-white text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap shadow-lg">
                    {bus.busNumber} · {Math.round(bus.speed)} km/h
                  </div>
                  <div
                    className="h-8 w-8 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg border-2 border-white/70"
                    style={{ transform: `rotate(${bus.heading}deg)` }}
                  >
                    <svg className="h-4 w-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2L19 21l-7-4-7 4 7-19z" />
                    </svg>
                  </div>
                </div>
              </OverlayView>
            ))}
          </GoogleMap>
        )}

        <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#0a0a0f] to-transparent pt-10 pb-4 px-6">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-white/60 font-medium">
              Smart Transit — Public Tracker ({routeData?.stops?.length || 0} stops)
            </span>
            {lastUpdateTime && (
              <span className="text-[10px] text-white/40 font-mono">
                Last update: {lastUpdateTime}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
