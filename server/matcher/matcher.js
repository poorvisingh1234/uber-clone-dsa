import { Geo } from './geo.js';
import { MinHeap } from './minHeap.js';

export function createMatcher({ drivers, riders, activeRides, kdTreeProvider }) {
  // Estimate ETA in minutes using straight-line distance / speed
  function etaMinFor(driver, riderPoint) {
    const dKm = Geo.haversineKm([driver.lat, driver.lng], riderPoint);
    const speed = Math.max(5, driver.speedKmph || 30); // prevent tiny values
    return { eta: (dKm / speed) * 60, distKm: dKm };
  }

  // Single rider request -> choose best driver by ETA, with tie-breakers
  function matchSingleRequest({ riderId, lat, lng, k=8 }) {
    // 1) KD-Tree nearest neighbors to narrow candidate set
    const kd = kdTreeProvider();
    const nn = kd.nearest([lat, lng], k, (a,b)=>Geo.haversineKm(a,b));

    // 2) Build a min-heap on ETA (priority by lower ETA; tie-break by rating desc)
    const heap = new MinHeap((x,y)=>{
      if (x.eta !== y.eta) return x.eta - y.eta;
      return y.rating - x.rating;
    });

    for (const { payload: driverId } of nn) {
      const d = drivers.get(driverId);
      if (!d || d.status !== 'available') continue;
      const { eta, distKm } = etaMinFor(d, [lat, lng]);
      heap.push({ key: eta, eta, distKm, driverId, rating: d.rating || 4.8 });
    }

    if (heap.size() === 0) return null;
    const best = heap.pop();
    return { driverId: best.driverId, etaMin: Number(best.eta.toFixed(1)), distanceKm: Number(best.distKm.toFixed(2)) };
  }

  // Batch assignment (optional): greedy matching riders->drivers by ETA
  function matchBatch(riderRequests) {
    const assignments = [];
    const used = new Set();
    for (const r of riderRequests) {
      const res = matchSingleRequest(r);
      if (res && !used.has(res.driverId)) {
        used.add(res.driverId);
        assignments.push({ riderId: r.riderId, ...res });
      }
    }
    return assignments;
  }

  return { matchSingleRequest, matchBatch };
}