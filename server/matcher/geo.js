export const Geo = {
  toRad: (deg) => (deg * Math.PI) / 180,
  haversineKm(a, b) {
    const R = 6371; // km
    const dLat = this.toRad(b[0] - a[0]);
    const dLng = this.toRad(b[1] - a[1]);
    const lat1 = this.toRad(a[0]);
    const lat2 = this.toRad(b[0]);
    const h = Math.sin(dLat/2)**2 + Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLng/2)**2;
    return 2 * R * Math.asin(Math.sqrt(h));
  },
  // Simple base32 geohash (subset)
  geohash(lat, lng, precision = 6) {
    const base32 = '0123456789bcdefghjkmnpqrstuvwxyz';
    let latRange = [-90, 90], lngRange = [-180, 180];
    let hash = '', bits = 0, bit = 0, ch = 0, even = true;

    while (hash.length < precision) {
      if (even) {
        const mid = (lngRange[0] + lngRange[1]) / 2;
        if (lng > mid) { ch = (ch << 1) + 1; lngRange[0] = mid; }
        else           { ch = (ch << 1) + 0; lngRange[1] = mid; }
      } else {
        const mid = (latRange[0] + latRange[1]) / 2;
        if (lat > mid) { ch = (ch << 1) + 1; latRange[0] = mid; }
        else           { ch = (ch << 1) + 0; latRange[1] = mid; }
      }
      even = !even;
      if (++bit === 5) { hash += base32[ch]; bit = 0; ch = 0; }
      bits++;
    }
    return hash;
  }
};