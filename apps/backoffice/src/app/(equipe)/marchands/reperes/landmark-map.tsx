'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { useActionState, useEffect, useRef, useState } from 'react';
import { cx } from '@/components/ui';
import { DOUALA, taraStyle } from '@/lib/map-data';
import { filterLandmarks, LIST_LIMIT } from '@/lib/landmarks';
import type { LandmarkList, PendingLandmarkList } from '@/lib/schemas';
import {
  type ActionState,
  approveLandmark,
  createLandmark,
  rejectLandmark,
  removeLandmark,
} from '../actions';

type GeoJsonData = Parameters<GeoJSONSource['setData']>[0];

const IDLE: ActionState = { error: null, done: false };
const INPUT =
  'block h-10 w-full rounded-xl border border-line bg-panel px-3 text-[14px] focus:border-accent-line focus:outline-none';

function landmarksData(items: LandmarkList['items']): GeoJsonData {
  return {
    type: 'FeatureCollection',
    features: items.map((item) => ({
      type: 'Feature',
      properties: { id: item.id, name: item.name },
      geometry: { type: 'Point', coordinates: [item.longitude, item.latitude] },
    })),
  } as GeoJsonData;
}

function draftData(point: [number, number] | null): GeoJsonData {
  return {
    type: 'FeatureCollection',
    features: point
      ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: point } }]
      : [],
  } as GeoJsonData;
}

/**
 * Repères de la carte (carrefours, ronds-points, lieux connus que la carte ne nomme pas) :
 * un clic place le repère, un nom, et il s'affiche dans les apps expéditeur et livreur.
 */
export function LandmarkMap({
  landmarks,
  pending,
}: {
  landmarks: LandmarkList;
  pending: PendingLandmarkList;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [state, save, saving] = useActionState(createLandmark, IDLE);
  const [removed, remove, removing] = useActionState(removeLandmark, IDLE);
  const [query, setQuery] = useState('');
  const [approved, approve, approving] = useActionState(approveLandmark, IDLE);
  const [rejected, reject, rejecting] = useActionState(rejectLandmark, IDLE);
  const found = filterLandmarks(landmarks.items, query);

  useEffect(() => {
    let disposed = false;
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    import('maplibre-gl')
      .then(({ Map, NavigationControl, setWorkerUrl }) => {
        if (disposed || !container.current) return;
        setWorkerUrl('/maplibre-gl-worker.mjs');
        const map = new Map({
          container: container.current,
          style: taraStyle(scheme.matches),
          center: DOUALA.center,
          zoom: DOUALA.zoom + 1,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          doubleClickZoom: false,
        });
        mapRef.current = map;
        map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
        map.on('load', () => {
          map.addSource('bo-landmark-draft', { type: 'geojson', data: draftData(null) });
          map.addLayer({
            id: 'bo-landmark-draft',
            type: 'circle',
            source: 'bo-landmark-draft',
            paint: {
              'circle-radius': 8,
              'circle-color': '#ff6a00',
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 3,
            },
          });
          // Repères proposés par les livreurs, en violet, en attente de l'équipe.
          map.addSource('bo-landmark-pending', { type: 'geojson', data: draftData(null) });
          map.addLayer({
            id: 'bo-landmark-pending',
            type: 'circle',
            source: 'bo-landmark-pending',
            paint: {
              'circle-radius': 7,
              'circle-color': '#7C3AED',
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2,
            },
          });
          map.getCanvas().style.cursor = 'crosshair';
          setReady(true);
        });
        map.on('click', (event) => setPoint([event.lngLat.lng, event.lngLat.lat]));
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const source = mapRef.current?.getSource('tara-landmarks') as GeoJSONSource | undefined;
    if (ready && source) void source.setData(landmarksData(landmarks.items));
  }, [landmarks, ready]);

  useEffect(() => {
    const source = mapRef.current?.getSource('bo-landmark-pending') as GeoJSONSource | undefined;
    if (ready && source) void source.setData(landmarksData(pending.items));
  }, [pending, ready]);

  useEffect(() => {
    const source = mapRef.current?.getSource('bo-landmark-draft') as GeoJSONSource | undefined;
    if (ready && source) void source.setData(draftData(point));
  }, [point, ready]);

  // Repère enregistré : le point provisoire s'efface, le repère apparaît avec les autres.
  useEffect(() => {
    if (state.done) setPoint(null);
  }, [state]);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <div className="relative overflow-hidden rounded-2xl border border-line">
          <div ref={container} className="h-[560px] w-full bg-panel-soft" />
          {failed ? (
            <p className="absolute inset-0 grid place-items-center text-muted">
              Carte indisponible pour le moment.
            </p>
          ) : (
            <p className="absolute top-3 left-3 rounded-xl bg-panel px-3 py-2 text-[13px] font-bold shadow-card">
              Cliquez à l’endroit exact du repère.
            </p>
          )}
        </div>
        <form
          action={save}
          className="mt-4 rounded-2xl border border-accent-line bg-panel-soft p-4"
        >
          <input type="hidden" name="latitude" value={point?.[1] ?? ''} />
          <input type="hidden" name="longitude" value={point?.[0] ?? ''} />
          <label className="block">
            <span className="text-[12px] font-bold text-muted">Nom du repère</span>
            <input
              name="name"
              required
              minLength={3}
              maxLength={80}
              placeholder="Carrefour Nkongmondo"
              className={cx(INPUT, 'mt-1')}
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving || !point}
              className="min-h-10 rounded-xl bg-brand px-4 text-[14px] font-extrabold text-on-brand disabled:opacity-60"
            >
              {saving ? 'Enregistrement…' : 'Ajouter le repère'}
            </button>
            {point ? (
              <span className="text-[12px] text-muted">
                Point placé : {point[1].toFixed(5)}, {point[0].toFixed(5)}
              </span>
            ) : null}
          </div>
          {state.error ? (
            <p role="alert" className="mt-2 text-[13px] font-bold text-danger">
              {state.error}
            </p>
          ) : state.done ? (
            <p role="status" className="mt-2 text-[13px] font-bold text-ok">
              Repère ajouté : il s’affiche dans les apps à leur prochaine ouverture.
            </p>
          ) : null}
        </form>
      </div>

      <div className="grid content-start gap-5">
        {pending.items.length > 0 ? (
          <section className="rounded-[22px] border border-accent-line bg-panel-soft p-5 shadow-card">
            <h2 className="font-display text-[17px] font-bold">
              À vérifier{' '}
              <span className="text-[14px] font-semibold text-muted">({pending.items.length})</span>
            </h2>
            <p className="mb-3 text-[13px] text-muted">
              Proposés par les livreurs (points violets). Corrigez le nom au besoin, puis validez :
              le repère s’affiche dans les apps.
            </p>
            <ul className="grid gap-3">
              {pending.items.map((item) => (
                <li key={item.id} className="rounded-xl border border-line bg-panel p-3">
                  <form action={approve}>
                    <input type="hidden" name="id" value={item.id} />
                    <input
                      name="name"
                      defaultValue={item.name}
                      required
                      minLength={3}
                      maxLength={80}
                      aria-label="Nom du repère"
                      className={INPUT}
                    />
                    <p className="mt-1 text-[12px] text-muted">
                      {item.proposedBy ? `Par ${item.proposedBy}, ` : ''}
                      le {new Date(item.proposedAt).toLocaleDateString('fr-FR')}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={approving}
                        className="min-h-9 rounded-xl bg-brand px-3 text-[13px] font-extrabold text-on-brand disabled:opacity-60"
                      >
                        Valider
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          mapRef.current?.flyTo({
                            center: [item.longitude, item.latitude],
                            zoom: 17,
                          })
                        }
                        className="text-[13px] font-bold hover:text-accent"
                      >
                        Voir sur la carte
                      </button>
                      <button
                        type="submit"
                        formAction={reject}
                        formNoValidate
                        disabled={rejecting}
                        className="text-[13px] font-bold text-danger hover:underline disabled:opacity-50"
                      >
                        Refuser
                      </button>
                    </div>
                  </form>
                </li>
              ))}
            </ul>
            {approved.error || rejected.error ? (
              <p role="alert" className="mt-2 text-[13px] font-bold text-danger">
                {approved.error ?? rejected.error}
              </p>
            ) : null}
          </section>
        ) : null}
        <section className="bo-glass rounded-[22px] p-5 shadow-card">
          <h2 className="font-display text-[17px] font-bold">
            Repères{' '}
            <span className="text-[14px] font-semibold text-muted">({landmarks.items.length})</span>
          </h2>
          <p className="mb-3 text-[13px] text-muted">
            Carrefours, ronds-points, marchés, écoles, lieux que tout le monde connaît.
          </p>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Chercher un repère"
            aria-label="Chercher un repère"
            className={cx(INPUT, 'mb-2')}
          />
          {found.length === 0 ? (
            <p className="text-[13px] text-muted">
              {landmarks.items.length === 0
                ? 'Aucun repère pour l’instant.'
                : 'Aucun repère trouvé.'}
            </p>
          ) : (
            <ul className="max-h-[520px] divide-y divide-line overflow-y-auto">
              {found.slice(0, LIST_LIMIT).map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2">
                  <button
                    type="button"
                    onClick={() =>
                      mapRef.current?.flyTo({ center: [item.longitude, item.latitude], zoom: 16 })
                    }
                    className="flex-1 text-left text-[14px] font-semibold hover:text-accent"
                  >
                    {item.name}
                  </button>
                  <form action={remove}>
                    <input type="hidden" name="id" value={item.id} />
                    <button
                      type="submit"
                      disabled={removing}
                      className="text-[12px] font-bold text-danger hover:underline disabled:opacity-50"
                    >
                      Retirer
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {found.length > LIST_LIMIT ? (
            <p className="mt-2 text-[12px] text-muted">
              {LIST_LIMIT} premiers sur {found.length} : affinez la recherche.
            </p>
          ) : null}
          <p className="mt-3 text-[12px] text-muted">
            Lieux importés : © contributeurs OpenStreetMap (licence ODbL).
          </p>
          {removed.error ? (
            <p role="alert" className="mt-2 text-[13px] font-bold text-danger">
              {removed.error}
            </p>
          ) : null}
        </section>
      </div>
    </div>
  );
}
