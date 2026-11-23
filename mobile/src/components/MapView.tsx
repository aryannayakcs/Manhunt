// Game map: MapLibre Native with the same dark OpenFreeMap style and overlays as the web map
// (frontend/components/MapView.tsx): zone ring, next-shrink dashed ring, jail, fuzzy hint circles,
// player markers (fading with age), replay polylines, and zone/jail editing handles.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, Marker, ViewAnnotation, type CameraRef } from '@maplibre/maplibre-react-native';
import { MAP_STYLE } from '../config.ts';
import type { LatLng } from '../lib/protocol.ts';
import type { Circle, Line, Mk } from '../lib/mapModel.ts';
import { circleBounds, circlePolygon } from '../lib/util.ts';
import { T } from '../theme.ts';

export interface MapProps {
  zone?: { center: LatLng | null; radiusM: number } | null;
  finalRadiusM?: number | null;
  jail?: { location: LatLng; radiusM: number } | null;
  markers?: Mk[];
  circles?: Circle[];
  lines?: Line[];
  dim?: boolean;
  /** Fit the zone on first render (and when a zone first appears), then leave the camera alone. */
  fit?: boolean;
  onPick?: (p: LatLng) => void;
  draggable?: LatLng | null;
  radiusHandle?: LatLng | null;
  onRadiusDrag?: (p: LatLng) => void;
  /** Fly the camera here whenever `key` changes (e.g. after a place search). */
  focus?: { p: LatLng; key: number } | null;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
}

const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features });

function MapViewImpl(p: MapProps) {
  const cam = useRef<CameraRef>(null);
  const fitted = useRef(false);
  const focusKey = useRef<number | null>(null);
  const zc = p.zone?.center ?? null;
  const zr = p.zone?.radiusM ?? 0;

  const [initial] = useState(() => {
    if (zc) return { bounds: circleBounds(zc, zr) };
    if (p.focus) return { center: [p.focus.p.lng, p.focus.p.lat] as [number, number], zoom: 15 };
    return { center: [0, 20] as [number, number], zoom: 1.5 };
  });

  // Fit once: already done by the initial camera if the zone existed at mount, else when it first appears.
  useEffect(() => {
    if (!p.fit || !zc || fitted.current) return;
    fitted.current = true;
    if (!('bounds' in initial)) cam.current?.fitBounds(circleBounds(zc, zr), { duration: 0 });
  }, [p.fit, zc, zr, initial]);

  useEffect(() => {
    if (p.focus && p.focus.key !== focusKey.current) {
      focusKey.current = p.focus.key; fitted.current = true;
      cam.current?.flyTo({ center: [p.focus.p.lng, p.focus.p.lat], zoom: 15, duration: 900 });
    }
  }, [p.focus]);

  const zoneData = useMemo(() => fc(zc ? [circlePolygon(zc, zr)] : []), [zc, zr]);
  const finalData = useMemo(() => fc(zc && p.finalRadiusM ? [circlePolygon(zc, p.finalRadiusM)] : []), [zc, p.finalRadiusM]);
  const jailData = useMemo(() => fc(p.jail ? [circlePolygon(p.jail.location, p.jail.radiusM, 32)] : []), [p.jail]);
  const circleData = useMemo(() => fc((p.circles ?? []).map((c) => ({ ...circlePolygon({ lat: c.lat, lng: c.lng }, Math.max(c.radiusM, 1.5), 32), properties: { c: c.color, o: c.opacity ?? 1 } }))), [p.circles]);
  const lineData = useMemo(() => fc((p.lines ?? []).map((l) => ({ type: 'Feature', properties: { c: l.color }, geometry: { type: 'LineString', coordinates: l.coords } }))), [p.lines]);
  const markers: Mk[] = [
    ...(p.jail ? [{ id: '__jail', lat: p.jail.location.lat, lng: p.jail.location.lng, color: T.warn, kind: 'label' as const, label: '⛓ JAIL' }] : []),
    ...(p.markers ?? []),
  ];
  const interactive = p.interactive ?? true;

  return (
    <View style={[st.box, p.style]}>
      <Map
        style={StyleSheet.absoluteFill} mapStyle={MAP_STYLE}
        logo={false} compass={false} scaleBar={false} touchRotate={false} touchPitch={false}
        dragPan={interactive} touchZoom={interactive} doubleTapZoom={interactive}
        attribution attributionPosition={{ bottom: 4, right: 6 }}
        onPress={p.onPick ? (e) => { const [lng, lat] = e.nativeEvent.lngLat; p.onPick?.({ lat, lng }); } : undefined}
      >
        <Camera ref={cam} initialViewState={initial} />
        <GeoJSONSource id="zone" data={zoneData}>
          <Layer id="zone-l" type="line" paint={{ 'line-color': p.dim ? T.tx2 : T.tx, 'line-width': 3, 'line-opacity': 0.9 }} />
        </GeoJSONSource>
        <GeoJSONSource id="final" data={finalData}>
          <Layer id="final-l" type="line" paint={{ 'line-color': T.warn, 'line-width': 2, 'line-dasharray': [2, 2] }} />
        </GeoJSONSource>
        <GeoJSONSource id="jail" data={jailData}>
          <Layer id="jail-f" type="fill" paint={{ 'fill-color': T.warn, 'fill-opacity': 0.18 }} />
          <Layer id="jail-l" type="line" paint={{ 'line-color': T.warn, 'line-width': 2 }} />
        </GeoJSONSource>
        <GeoJSONSource id="circles" data={circleData}>
          <Layer id="circ-f" type="fill" paint={{ 'fill-color': ['get', 'c'], 'fill-opacity': ['*', 0.18, ['get', 'o']] }} />
          <Layer id="circ-l" type="line" paint={{ 'line-color': ['get', 'c'], 'line-width': 2, 'line-opacity': ['get', 'o'], 'line-dasharray': [2, 2] }} />
        </GeoJSONSource>
        <GeoJSONSource id="lines" data={lineData}>
          <Layer id="lines-l" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': ['get', 'c'], 'line-width': 3, 'line-opacity': 0.85 }} />
        </GeoJSONSource>

        {markers.map((m) => (
          <Marker key={m.id} id={m.id} lngLat={[m.lng, m.lat]} anchor="center">
            <MarkerBody m={m} />
          </Marker>
        ))}

        {p.draggable ? (
          <ViewAnnotation id="__drag" draggable lngLat={[p.draggable.lng, p.draggable.lat]} anchor="center"
            onDragEnd={(e) => { const [lng, lat] = e.nativeEvent.lngLat; p.onPick?.({ lat, lng }); }}>
            <View accessibilityLabel="Drag to move" style={st.dragHandle} />
          </ViewAnnotation>
        ) : null}
        {p.radiusHandle ? (
          <ViewAnnotation id="__radius" draggable lngLat={[p.radiusHandle.lng, p.radiusHandle.lat]} anchor="center"
            onDrag={(e) => { const [lng, lat] = e.nativeEvent.lngLat; p.onRadiusDrag?.({ lat, lng }); }}
            onDragEnd={(e) => { const [lng, lat] = e.nativeEvent.lngLat; p.onRadiusDrag?.({ lat, lng }); }}>
            <View accessibilityLabel="Drag to resize the zone" style={st.radiusHandle} />
          </ViewAnnotation>
        ) : null}
      </Map>
    </View>
  );
}

function MarkerBody({ m }: { m: Mk }) {
  const dot = m.kind === 'tri'
    ? <View style={[st.tri, { borderBottomColor: m.color }]} />
    : m.kind === 'you'
      ? <View style={[st.youHalo, { backgroundColor: m.color + '40' }]}><View style={[st.you, { backgroundColor: m.color }]} /></View>
      : m.kind === 'label' ? null
      : <View style={[st.dot, { backgroundColor: m.color }]} />;
  return (
    <View pointerEvents="none" style={{ alignItems: 'center', opacity: m.opacity ?? 1 }}>
      {m.label ? <Text style={[st.label, { color: m.color, borderColor: m.color }]} numberOfLines={1}>{m.label}</Text> : null}
      {dot}
      {m.sub ? <Text style={[st.sub, m.subBad && { color: T.danger }]}>{m.sub}</Text> : null}
    </View>
  );
}

export const MapView = memo(MapViewImpl);

const st = StyleSheet.create({
  box: { flex: 1, minHeight: 120, borderRadius: 22, overflow: 'hidden', backgroundColor: '#06090a', borderWidth: 1, borderColor: T.line },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: '#000' },
  tri: { width: 0, height: 0, borderLeftWidth: 10, borderRightWidth: 10, borderBottomWidth: 20, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  youHalo: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  you: { width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: '#fff' },
  label: { backgroundColor: '#000d', borderWidth: 1.5, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 1, fontSize: 13, fontFamily: T.uiBold, marginBottom: 2, overflow: 'hidden' },
  sub: { color: T.tx2, backgroundColor: '#000a', borderRadius: 6, paddingHorizontal: 4, marginTop: 2, fontSize: 10, fontFamily: T.uiBold, overflow: 'hidden' },
  dragHandle: { width: 34, height: 34, borderRadius: 4, backgroundColor: '#fff', borderWidth: 4, borderColor: '#000', shadowColor: T.runner, shadowOpacity: 1, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
  radiusHandle: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#000', borderWidth: 4, borderColor: '#fff', shadowColor: T.runner, shadowOpacity: 1, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } },
});
