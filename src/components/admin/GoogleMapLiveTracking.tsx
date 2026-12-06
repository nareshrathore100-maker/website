import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  Polyline,
} from '@vis.gl/react-google-maps';
import {
  MapPin,
  RefreshCw,
  Navigation,
  Clock,
  Route,
  Search,
  AlertTriangle,
  Store,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { EmployeeLiveStatus, EmployeeLocationPing, UserRole } from '../../types';

type RoleFilter = 'ALL' | 'SALESMAN' | 'DELIVERY_BOY' | 'DUTY_ON' | 'OFFLINE';

interface LoadedRouteHistory {
  employee: {
    userId: string;
    userName: string;
    employeeId?: string;
    role: UserRole;
    dutyStatus: 'ON' | 'OFF';
    consentGiven: boolean;
    currentLocation?: { lat: number; lng: number; address?: string; updatedAt: string };
  };
  date: string;
  pings: EmployeeLocationPing[];
  visitedRetailers: Array<{
    retailerId: string;
    shopName: string;
    village: string;
    time: string;
    result: string;
    lat?: number;
    lng?: number;
  }>;
}

const DEFAULT_MAP_CENTER = { lat: 27.568, lng: 80.682 };

interface GoogleMapLiveTrackingProps {
  onSelectEmployee?: (emp: EmployeeLiveStatus) => void;
  externalSelectedEmployeeId?: string | null;
}

export const GoogleMapLiveTracking: React.FC<GoogleMapLiveTrackingProps> = ({
  onSelectEmployee,
  externalSelectedEmployeeId,
}) => {
  const {
    employeeLiveLocations,
    companySettings,
    fetchLiveTracking,
    fetchEmployeeTrackingHistory,
  } = useApp();

  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const deliveryCfg = companySettings.deliverySettings;
  const liveTrackingEnabled = deliveryCfg?.liveTrackingEnabled !== false;
  const dutyStartHour = deliveryCfg?.dutyStartHour ?? 8;
  const dutyEndHour = deliveryCfg?.dutyEndHour ?? 21;

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [historyDate, setHistoryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeHistory, setRouteHistory] = useState<LoadedRouteHistory | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetchLiveTracking();
      if (res?.updatedAt) {
        setLastSyncedAt(res.updatedAt);
      } else {
        setLastSyncedAt(new Date().toISOString());
      }
    } finally {
      setRefreshing(false);
    }
  }, [fetchLiveTracking]);

  useEffect(() => {
    void handleRefresh();
    const timer = window.setInterval(() => {
      void fetchLiveTracking();
      setLastSyncedAt(new Date().toISOString());
    }, 20000);
    return () => window.clearInterval(timer);
  }, [fetchLiveTracking, handleRefresh]);

  useEffect(() => {
    if (externalSelectedEmployeeId) {
      setSelectedEmpId(externalSelectedEmployeeId);
    }
  }, [externalSelectedEmployeeId]);

  const loadRouteForEmployee = async (userId: string, dateStr: string) => {
    setLoadingRoute(true);
    setRouteError(null);
    try {
      const data = await fetchEmployeeTrackingHistory(userId, dateStr);
      if (data) {
        setRouteHistory(data);
        setSelectedEmpId(userId);
      } else {
        setRouteError('Selected date के लिए route history लोड नहीं हो सकी।');
      }
    } catch (err) {
      setRouteError(err instanceof Error ? err.message : 'Route history error');
    } finally {
      setLoadingRoute(false);
    }
  };

  const filteredEmployees = useMemo(() => {
    return employeeLiveLocations.filter((emp) => {
      if (roleFilter === 'SALESMAN' && emp.role !== 'SALESMAN') return false;
      if (roleFilter === 'DELIVERY_BOY' && emp.role !== 'DELIVERY_BOY') return false;
      if (roleFilter === 'DUTY_ON' && emp.dutyStatus !== 'ON') return false;
      if (roleFilter === 'OFFLINE' && emp.isOnline) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          emp.userName.toLowerCase().includes(q) ||
          (emp.employeeId || '').toLowerCase().includes(q) ||
          emp.phone.toLowerCase().includes(q) ||
          (emp.address || '').toLowerCase().includes(q) ||
          (emp.assignedBeat || '').toLowerCase().includes(q) ||
          (emp.assignedRoute || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [employeeLiveLocations, roleFilter, searchQuery]);

  const mappableEmployees = useMemo(
    () =>
      filteredEmployees.filter(
        (e): e is EmployeeLiveStatus & { lat: number; lng: number } =>
          typeof e.lat === 'number' &&
          typeof e.lng === 'number' &&
          Number.isFinite(e.lat) &&
          Number.isFinite(e.lng)
      ),
    [filteredEmployees]
  );

  const selectedEmployee = useMemo(
    () => mappableEmployees.find((e) => e.userId === selectedEmpId) || null,
    [mappableEmployees, selectedEmpId]
  );

  const mapCenter = useMemo(() => {
    if (selectedEmployee) {
      return { lat: selectedEmployee.lat, lng: selectedEmployee.lng };
    }
    if (routeHistory && routeHistory.pings.length > 0) {
      const last = routeHistory.pings[routeHistory.pings.length - 1];
      return { lat: last.lat, lng: last.lng };
    }
    if (mappableEmployees.length > 0) {
      return { lat: mappableEmployees[0].lat, lng: mappableEmployees[0].lng };
    }
    return DEFAULT_MAP_CENTER;
  }, [selectedEmployee, routeHistory, mappableEmployees]);

  const routePath = useMemo(() => {
    if (!routeHistory || routeHistory.pings.length === 0) return [];
    return routeHistory.pings.map((p) => ({ lat: p.lat, lng: p.lng }));
  }, [routeHistory]);

  const stats = useMemo(() => {
    const total = employeeLiveLocations.length;
    const dutyOn = employeeLiveLocations.filter((e) => e.dutyStatus === 'ON').length;
    const online = employeeLiveLocations.filter((e) => e.isOnline).length;
    const withCoords = employeeLiveLocations.filter(
      (e) => typeof e.lat === 'number' && typeof e.lng === 'number'
    ).length;
    return { total, dutyOn, online, withCoords };
  }, [employeeLiveLocations]);

  const formatDateTime = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header & Status Strip */}
      <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-[var(--erp-text)] flex items-center gap-2">
              <Navigation className="w-5 h-5 text-[#13A89E]" />
              <span>फ़ील्ड टीम लाइव GPS लोकेशन व रूट ट्रैकिंग (Google Maps)</span>
            </h3>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              केवल Explicit Consent + Duty ON कर्मचारियों का वास्तविक GPS पिंग ({dutyStartHour}:00 – {dutyEndHour}:00 IST) ·
              {liveTrackingEnabled ? ' Live Tracking ACTIVE' : ' Admin Policy द्वारा Tracking PAUSED'}
              {lastSyncedAt ? ` · Synced ${formatDateTime(lastSyncedAt)}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={historyDate}
              onChange={(e) => setHistoryDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono text-[11px]"
              aria-label="Route history date"
            />
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-3.5 py-2 rounded-xl bg-[#142B3B] hover:bg-[#13A89E] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh Live GPS'}</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
            <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Total Field Staff</span>
            <strong className="text-lg font-black tabular-nums text-[var(--erp-text)]">{stats.total}</strong>
          </div>
          <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30">
            <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300 block">Duty ON</span>
            <strong className="text-lg font-black tabular-nums text-emerald-800 dark:text-emerald-200">{stats.dutyOn}</strong>
          </div>
          <div className="p-3 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/30">
            <span className="text-[10px] font-bold uppercase text-teal-700 dark:text-teal-300 block">Live Signal (&lt;10m)</span>
            <strong className="text-lg font-black tabular-nums text-teal-800 dark:text-teal-200">{stats.online}</strong>
          </div>
          <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
            <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">With GPS Coords</span>
            <strong className="text-lg font-black tabular-nums text-[var(--erp-text)]">{stats.withCoords}</strong>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'ALL', label: `All (${employeeLiveLocations.length})` },
                { id: 'SALESMAN', label: 'Salesman' },
                { id: 'DELIVERY_BOY', label: 'Delivery Boy' },
                { id: 'DUTY_ON', label: 'Duty ON' },
                { id: 'OFFLINE', label: 'Offline / Last Known' },
              ] as Array<{ id: RoleFilter; label: string }>
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setRoleFilter(chip.id)}
                className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                  roleFilter === chip.id
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[var(--erp-text)] border border-[var(--erp-border)]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--erp-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, ID, beat, route..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs"
            />
          </div>
        </div>
      </div>

      {/* Google Map Canvas */}
      {!apiKey ? (
        <div className="p-4 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-sm">Google Maps API Key Not Configured (`VITE_GOOGLE_MAPS_API_KEY`)</div>
            <p className="text-[11px]">
              Map pins के लिए `.env` में `VITE_GOOGLE_MAPS_API_KEY` सेट करें। वास्तविक कर्मचारियों के GPS पिंग नीचे Live Directory तालिका में उपलब्ध हैं।
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-3 shadow-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
            <div className="flex flex-wrap items-center gap-3 font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#13A89E]" /> Salesman (Duty ON)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E5B86B]" /> Delivery Boy (Duty ON)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Offline / Last Known
              </span>
              {routeHistory && (
                <span className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" /> Visited Shops &amp; Route ({routeHistory.employee.userName})
                </span>
              )}
            </div>
            {mappableEmployees.length === 0 && (
              <span className="text-[var(--erp-muted)]">
                अभी किसी भी चयनित कर्मचारी का live GPS ping प्राप्त नहीं हुआ है।
              </span>
            )}
          </div>

          <div className="w-full h-[520px] rounded-2xl overflow-hidden border border-[var(--erp-border)] relative">
            <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                defaultCenter={mapCenter}
                defaultZoom={11}
                gestureHandling="greedy"
                className="w-full h-full"
              >
                {mappableEmployees.map((emp) => {
                  const isDutyOn = emp.dutyStatus === 'ON';
                  const bg = !isDutyOn
                    ? '#64748B'
                    : emp.role === 'SALESMAN'
                    ? '#13A89E'
                    : '#E5B86B';
                  const border = !isDutyOn
                    ? '#334155'
                    : emp.role === 'SALESMAN'
                    ? '#0F766E'
                    : '#B45309';
                  const glyphColor =
                    isDutyOn && emp.role === 'DELIVERY_BOY' ? '#142B3B' : '#FFFFFF';
                  const glyphText = emp.role === 'SALESMAN' ? 'S' : 'D';

                  return (
                    <AdvancedMarker
                      key={emp.userId}
                      position={{ lat: emp.lat, lng: emp.lng }}
                      title={`${emp.userName} (${emp.role})${emp.currentActivity ? ` - ${emp.currentActivity}` : ''}`}
                      onClick={() => {
                        setSelectedEmpId(emp.userId);
                        onSelectEmployee?.(emp);
                      }}
                    >
                      <Pin
                        background={bg}
                        borderColor={border}
                        glyphColor={glyphColor}
                        glyphText={glyphText}
                        scale={selectedEmpId === emp.userId ? 1.25 : 1.05}
                      />
                    </AdvancedMarker>
                  );
                })}

                {selectedEmployee && (
                  <InfoWindow
                    position={{ lat: selectedEmployee.lat, lng: selectedEmployee.lng }}
                    onCloseClick={() => setSelectedEmpId(null)}
                  >
                    <div className="p-1.5 min-w-[235px] text-slate-900 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <strong className="text-sm block">{selectedEmployee.userName}</strong>
                          <span className="text-[10px] font-mono text-slate-500">
                            ID: {selectedEmployee.employeeId || selectedEmployee.userId}
                          </span>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            selectedEmployee.dutyStatus === 'ON'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {selectedEmployee.dutyStatus === 'ON' ? 'Duty ON' : 'Duty OFF'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {selectedEmployee.role.replace('_', ' ')} · {selectedEmployee.phone}
                      </div>
                      {selectedEmployee.currentActivity && (
                        <div className="px-2 py-1 rounded bg-teal-50 border border-teal-200 text-[11px] font-bold text-teal-900">
                          Activity: {selectedEmployee.currentActivity.replace(/_/g, ' ')}
                          {selectedEmployee.currentShopName ? ` · ${selectedEmployee.currentShopName}` : ''}
                          {selectedEmployee.currentOrderNumber ? ` (${selectedEmployee.currentOrderNumber})` : ''}
                        </div>
                      )}
                      <div className="text-[11px] font-medium">
                        {selectedEmployee.address ||
                          `${selectedEmployee.lat.toFixed(5)}, ${selectedEmployee.lng.toFixed(5)}`}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {selectedEmployee.isOnline ? 'Live Online' : 'Offline / Last Known'} ·{' '}
                          {formatDateTime(selectedEmployee.lastUpdatedAt)}
                        </span>
                      </div>
                      <div className="flex gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => void loadRouteForEmployee(selectedEmployee.userId, historyDate)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Route className="w-3.5 h-3.5" />
                          <span>Route ({historyDate})</span>
                        </button>
                        {onSelectEmployee && (
                          <button
                            type="button"
                            onClick={() => onSelectEmployee(selectedEmployee)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#13A89E] text-white font-bold text-[11px] cursor-pointer"
                          >
                            Full Details
                          </button>
                        )}
                      </div>
                    </div>
                  </InfoWindow>
                )}

                {routePath.length >= 2 && (
                  <Polyline
                    path={routePath}
                    strokeColor="#0F766E"
                    strokeOpacity={0.85}
                    strokeWeight={4}
                  />
                )}

                {routeHistory?.visitedRetailers
                  .filter(
                    (vr): vr is typeof vr & { lat: number; lng: number } =>
                      typeof vr.lat === 'number' && typeof vr.lng === 'number'
                  )
                  .map((vr, idx) => (
                    <AdvancedMarker
                      key={`${vr.retailerId}-${idx}`}
                      position={{ lat: vr.lat, lng: vr.lng }}
                      title={`${vr.shopName} (${vr.village}) - ${vr.result}`}
                    >
                      <Pin
                        background="#4F46E5"
                        borderColor="#312E81"
                        glyphColor="#FFFFFF"
                        glyphText={String(idx + 1)}
                        scale={0.95}
                      />
                    </AdvancedMarker>
                  ))}
              </GoogleMap>
            </APIProvider>
          </div>
        </div>
      )}

      {/* Selected Employee Route History Panel */}
      {(loadingRoute || routeError || routeHistory) && (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-3">
            <div>
              <h4 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-2">
                <Route className="w-4 h-4 text-[#13A89E]" />
                <span>
                  रूट और विज़िटेड शॉप हिस्ट्री
                  {routeHistory ? ` — ${routeHistory.employee.userName} (${routeHistory.date})` : ''}
                </span>
              </h4>
              {routeHistory && (
                <p className="text-[11px] text-[var(--erp-muted)]">
                  Total GPS Pings: <strong>{routeHistory.pings.length}</strong> · Visited Shops:{' '}
                  <strong>{routeHistory.visitedRetailers.length}</strong>
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setRouteHistory(null);
                setRouteError(null);
              }}
              className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Close Route
            </button>
          </div>

          {loadingRoute && <p className="text-[var(--erp-muted)]">Loading route history...</p>}
          {routeError && <p className="text-rose-600 font-bold">{routeError}</p>}

          {routeHistory && !loadingRoute && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h5 className="font-bold text-xs text-[var(--erp-text)] flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Visited Shops ({routeHistory.visitedRetailers.length})</span>
                </h5>
                {routeHistory.visitedRetailers.length === 0 ? (
                  <p className="text-[11px] text-[var(--erp-muted)] p-3 rounded-xl bg-[var(--erp-surface-2)]">
                    इस तिथि में कोई विज़िटेड दुकान लॉग नहीं है।
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                    {routeHistory.visitedRetailers.map((vr, idx) => (
                      <div
                        key={`${vr.retailerId}-${idx}`}
                        className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-[var(--erp-text)]">
                            #{idx + 1} {vr.shopName}
                          </div>
                          <div className="text-[11px] text-[var(--erp-muted)]">
                            {vr.village} · {vr.result}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-[var(--erp-muted)]">{vr.time}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h5 className="font-bold text-xs text-[var(--erp-text)] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#13A89E]" />
                  <span>GPS Ping Timeline ({routeHistory.pings.length})</span>
                </h5>
                {routeHistory.pings.length === 0 ? (
                  <p className="text-[11px] text-[var(--erp-muted)] p-3 rounded-xl bg-[var(--erp-surface-2)]">
                    इस तिथि में कोई वास्तविक GPS पिंग उपलब्ध नहीं है।
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                    {routeHistory.pings.slice(-25).reverse().map((p) => (
                      <div
                        key={p.id}
                        className="p-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2"
                      >
                        <div className="truncate">
                          <span className="font-mono text-[11px] font-bold text-[var(--erp-text)]">
                            {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                          </span>
                          {p.address && (
                            <span className="block text-[10px] text-[var(--erp-muted)] truncate">{p.address}</span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-[var(--erp-muted)] shrink-0">
                          {formatDateTime(p.timestamp)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Employee Live Location Directory Table */}
      <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-sm text-[var(--erp-text)]">
            लाइव फ़ील्ड कर्मचारी लोकेशन डायरेक्टरी ({filteredEmployees.length})
          </h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--erp-border)] text-[11px] text-[var(--erp-muted)] uppercase">
                <th className="py-2.5 pr-3">Employee</th>
                <th className="py-2.5 px-3">Role / Beat / Route</th>
                <th className="py-2.5 px-3">Consent &amp; Duty</th>
                <th className="py-2.5 px-3">Signal &amp; Current Activity</th>
                <th className="py-2.5 px-3">Last Real Location</th>
                <th className="py-2.5 pl-3 text-right">Route Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--erp-border)]">
              {filteredEmployees.map((emp) => (
                <tr key={emp.userId} className="hover:bg-[var(--erp-surface-2)]/50">
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-[var(--erp-text)]">{emp.userName}</div>
                    <div className="text-[11px] text-[var(--erp-muted)] font-mono">
                      {emp.employeeId || emp.userId} · {emp.phone}
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-bold text-[10px]">
                      {emp.role.replace('_', ' ')}
                    </span>
                    {(emp.assignedBeat || emp.assignedRoute) && (
                      <div className="text-[10px] text-[var(--erp-muted)] mt-0.5">
                        {emp.assignedBeat || emp.assignedRoute}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
                          emp.consentGiven
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        {emp.consentGiven ? 'Consent OK' : 'No Consent'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          emp.dutyStatus === 'ON'
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        Duty {emp.dutyStatus}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        emp.isOnline
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {emp.isOnline ? 'Online' : 'Offline / Last Known'}
                    </span>
                    {emp.currentActivity && (
                      <div className="text-[10px] font-bold text-[#13A89E] mt-0.5">
                        {emp.currentActivity.replace(/_/g, ' ')}
                        {emp.currentShopName ? ` · ${emp.currentShopName}` : ''}
                      </div>
                    )}
                    <div className="text-[10px] text-[var(--erp-muted)] mt-0.5">
                      {formatDateTime(emp.lastUpdatedAt)}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 max-w-xs">
                    {typeof emp.lat === 'number' && typeof emp.lng === 'number' ? (
                      <div>
                        <div className="font-mono font-semibold text-[var(--erp-text)]">
                          {emp.lat.toFixed(5)}, {emp.lng.toFixed(5)}
                        </div>
                        {emp.address && (
                          <div className="text-[10px] text-[var(--erp-muted)] truncate">{emp.address}</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[var(--erp-muted)]">No GPS ping recorded</span>
                    )}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {onSelectEmployee && (
                        <button
                          type="button"
                          onClick={() => onSelectEmployee(emp)}
                          className="px-2.5 py-1 rounded-lg border border-[#13A89E]/40 text-[#13A89E] font-bold text-[11px] cursor-pointer"
                        >
                          Details
                        </button>
                      )}
                      {typeof emp.lat === 'number' && typeof emp.lng === 'number' && (
                        <button
                          type="button"
                          onClick={() => setSelectedEmpId(emp.userId)}
                          className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:bg-[var(--erp-surface)] font-bold text-[11px] cursor-pointer"
                        >
                          Focus Pin
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void loadRouteForEmployee(emp.userId, historyDate)}
                        className="px-2.5 py-1 rounded-lg bg-[#142B3B] hover:bg-[#13A89E] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Route className="w-3 h-3" /> Route
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredEmployees.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[var(--erp-muted)]">
                    कोई matching फ़ील्ड कर्मचारी नहीं मिला।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
