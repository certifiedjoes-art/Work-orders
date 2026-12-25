// Map image storage (IndexedDB, not localStorage): map PNGs can be several
// MB each, which localStorage can't hold. This is what lets a map opened
// once keep working with zero signal from then on, and what a map loaded
// straight from an AirDropped/emailed PDF (never touching Firebase) is
// backed by entirely — see addLocalMapFromFile / uploadMapPdf.
function idbOpenDriverDocsDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('harderDriverDocs', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('docs')) req.result.createObjectStore('docs');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbSetDriverDocBlob(docId, blob) {
  try {
    const db = await idbOpenDriverDocsDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('docs', 'readwrite');
      tx.objectStore('docs').put(blob, docId);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    // IndexedDB unavailable — the document still works over the network
    // while signal holds, it just won't be available fully offline
  }
}
async function idbGetDriverDocBlob(docId) {
  try {
    const db = await idbOpenDriverDocsDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('docs', 'readonly');
      const req = tx.objectStore('docs').get(docId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return null;
  }
}
async function idbDeleteDriverDocBlob(docId) {
  try {
    const db = await idbOpenDriverDocsDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('docs', 'readwrite');
      tx.objectStore('docs').delete(docId);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    // nothing to clean up if it was never cached
  }
}
function idbOpenMapDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('harderMapImages', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('images')) req.result.createObjectStore('images');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbSetMapImageBlob(mapId, blob) {
  try {
    const db = await idbOpenMapDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite');
      tx.objectStore('images').put(blob, mapId);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    // IndexedDB unavailable — the map still works over the network while
    // signal holds, it just won't be available fully offline
  }
}
async function idbGetMapImageBlob(mapId) {
  try {
    const db = await idbOpenMapDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('images', 'readonly');
      const req = tx.objectStore('images').get(mapId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return null;
  }
}
// ---- Older machine tracks, kept on the admin's phone (compressed) --------------
// A track that ended more than ~20 minutes ago never changes again (the server
// finishes repairing it within 15 minutes of clock-out), so once an admin's
// phone has downloaded it, it is saved here and never downloaded again. Stored
// as: points packed into small whole-number steps, then gzip-compressed (about
// a tenth of the size). If the phone can't gzip, the packed text is stored as is.
const TRACK_FINAL_AFTER_MS = 20 * 60 * 1000;
function isFinalTrack(t) {
  if (!t || !t.endedAt) return false;
  const e = new Date(t.endedAt).getTime();
  return !isNaN(e) && Date.now() - e > TRACK_FINAL_AFTER_MS;
}
function idbOpenTrackArchive() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('harderTrackArchive', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('tracks')) req.result.createObjectStore('tracks', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function gzipText(text) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('gzip');
    const w = cs.writable.getWriter();
    w.write(new TextEncoder().encode(text));
    w.close();
    return await new Response(cs.readable).arrayBuffer();
  } catch (e) { return null; }
}
async function gunzipBuffer(buf) {
  const ds = new DecompressionStream('gzip');
  const w = ds.writable.getWriter();
  w.write(new Uint8Array(buf));
  w.close();
  return await new Response(ds.readable).text();
}
function packTrack(track) {
  const pts = Array.isArray(track.points) ? track.points : Object.values(track.points || {});
  const simple = pts.every((p) => p && typeof p.lat === 'number' && typeof p.lng === 'number' && p.time && Object.keys(p).length === 3);
  const rest = { ...track };
  delete rest.points;
  if (!simple) return JSON.stringify({ rest, raw: pts });
  const flat = [];
  let la = 0, lg = 0, tm = 0;
  pts.forEach((p) => {
    const a = Math.round(p.lat * 1e6), g = Math.round(p.lng * 1e6), t = new Date(p.time).getTime();
    flat.push(a - la, g - lg, t - tm);
    la = a; lg = g; tm = t;
  });
  return JSON.stringify({ rest, d: flat });
}
function unpackTrack(text) {
  const o = JSON.parse(text);
  if (o.raw) return { ...o.rest, points: o.raw };
  const points = [];
  let la = 0, lg = 0, tm = 0;
  for (let i = 0; i < o.d.length; i += 3) {
    la += o.d[i]; lg += o.d[i + 1]; tm += o.d[i + 2];
    points.push({ lat: la / 1e6, lng: lg / 1e6, time: new Date(tm).toISOString() });
  }
  return { ...o.rest, points };
}
async function trackArchivePut(track) {
  try {
    if (!track || !track.id) return;
    const text = packTrack(track);
    const z = await gzipText(text);
    const db = await idbOpenTrackArchive();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('tracks', 'readwrite');
      tx.objectStore('tracks').put(z ? { id: track.id, z } : { id: track.id, text });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) { /* storage unavailable or full — the track just downloads again next time */ }
}
async function trackArchiveGetMany(ids) {
  const out = new Map();
  try {
    const db = await idbOpenTrackArchive();
    await Promise.all(ids.map((id) => new Promise((resolve) => {
      const req = db.transaction('tracks', 'readonly').objectStore('tracks').get(id);
      req.onsuccess = async () => {
        try {
          const rec = req.result;
          if (rec) out.set(id, unpackTrack(rec.z ? await gunzipBuffer(rec.z) : rec.text));
        } catch (e) { /* unreadable copy — treated as not saved */ }
        resolve();
      };
      req.onerror = () => resolve();
    })));
  } catch (e) { /* no storage */ }
  return out;
}
async function trackArchiveClear() {
  try {
    const db = await idbOpenTrackArchive();
    await new Promise((resolve) => {
      const tx = db.transaction('tracks', 'readwrite');
      tx.objectStore('tracks').clear();
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch (e) { /* nothing to clear */ }
}
// Just the list of track ids (a few bytes each) — not the tracks themselves.
async function fetchTrackKeysShallow() {
  let url = firebase.app().options.databaseURL.replace(/\/$/, '') + '/machineTrackRecords.json?shallow=true';
  try {
    const u = firebase.auth().currentUser;
    if (u) url += '&auth=' + encodeURIComponent(await u.getIdToken());
  } catch (e) { /* anonymous read */ }
  const res = await fetch(url);
  if (!res.ok) throw new Error('track list ' + res.status);
  return Object.keys((await res.json()) || {}).sort();
}
function mergeTracks(live, archived) {
  const byId = new Map();
  archived.forEach((t) => byId.set(t.id, t));
  live.forEach((t) => byId.set(t.id, t)); // live copy wins
  return Array.from(byId.values()).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
async function idbDeleteMapImageBlob(mapId) {
  try {
    const db = await idbOpenMapDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite');
      tx.objectStore('images').delete(mapId);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    // nothing to clean up if it was never stored
  }
}

// Camp iPad mode — a per-device switch (admin turns it on in Settings) for a
// shared tablet in camp: everyone always signs in with name + PIN, nobody is
// remembered, and the tablet signs the person out by itself when they're done.
// Clocks keep running because they live in the database, not on the tablet.
// Low data mode — a separate per-device switch (admin turns it on in Settings) for a device
// on a weak or capped connection (e.g. a hotspot): timesheets only, no maps / Samsara /
// work orders, a short history window, and no automatic app updates. Turn it off and
// the device goes back to the full app and updates itself again.
