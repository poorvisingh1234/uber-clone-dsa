import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import { Geo } from './matcher/geo.js';
import { KDTree } from './matcher/kdTree.js';
import { MinHeap } from './matcher/minHeap.js';
import { createMatcher } from './matcher/matcher.js';
import { startDriverSimulator } from './sim/driverSimulator.js';

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// In-memory stores
const drivers = new Map();        // driverId -> { id, lat, lng, status, rating, speedKmph }
const riders = new Map();         // riderId -> { id, lat, lng, status }
const activeRides = new Map();    // rideId -> { ... }

// Spatial index (KD-Tree on [lat, lng])
let kdTree = new KDTree();

// Utility to rebuild KD-Tree from current drivers (called periodically)
function rebuildKD() {
  const points = [];
  for (const d of drivers.values()) {
    if (d.status === 'available') points.push({ point: [d.lat, d.lng], payload: d.id });
  }
  kdTree = KDTree.fromPoints(points);
}

setInterval(rebuildKD, 2000);

// Matcher instance
const matcher = createMatcher({ drivers, riders, activeRides, kdTreeProvider: () => kdTree });

// Socket.IO for realtime telemetry
io.on('connection', (socket) => {
  // Driver sends location updates
  socket.on('driver:hello', (payload) => {
    const { id, lat, lng, rating = 4.8, speedKmph = 30 } = payload;
    drivers.set(id, { id, lat, lng, rating, speedKmph, status: 'available' });
    socket.join(`driver:${id}`);
    io.emit('driver:update', drivers.get(id));
  });

  socket.on('driver:loc', ({ id, lat, lng }) => {
    const d = drivers.get(id);
    if (!d) return;
    d.lat = lat; d.lng = lng;
    if (d.status === 'available') io.emit('driver:update', d);
  });

  socket.on('driver:status', ({ id, status }) => {
    const d = drivers.get(id);
    if (!d) return;
    d.status = status;
    io.emit('driver:update', d);
  });

  // Rider registers and requests rides
  socket.on('rider:hello', ({ id, lat, lng }) => {
    riders.set(id, { id, lat, lng, status: 'idle' });
    socket.join(`rider:${id}`);
  });

  socket.on('rider:request', async ({ riderId, lat, lng }) => {
    const rider = riders.get(riderId) || { id: riderId, lat, lng, status: 'idle' };
    rider.lat = lat; rider.lng = lng; rider.status = 'searching';
    riders.set(riderId, rider);

    const assignment = matcher.matchSingleRequest({ riderId, lat, lng });
    if (!assignment) {
      io.to(`rider:${riderId}`).emit('ride:no-driver');
      return;
    }

    const { driverId, etaMin, distanceKm } = assignment;
    const rideId = `ride_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    const driver = drivers.get(driverId);

    driver.status = 'enroute';
    const ride = { rideId, riderId, driverId, status: 'driver_enroute', etaMin, distanceKm };
    activeRides.set(rideId, ride);

    io.to(`rider:${riderId}`).emit('ride:assigned', { ...ride, driver });
    io.to(`driver:${driverId}`).emit('ride:offer', { ...ride, rider });
  });

  // Driver accepts ride
  socket.on('driver:accept', ({ rideId, driverId }) => {
    const ride = activeRides.get(rideId);
    if (!ride || ride.driverId !== driverId) return;
    ride.status = 'accepted';
    const driver = drivers.get(driverId);
    io.to(`rider:${ride.riderId}`).emit('ride:status', { ...ride, driver });
  });

  // Driver picks up rider
  socket.on('ride:start', ({ rideId }) => {
    const ride = activeRides.get(rideId);
    if (!ride) return;
    ride.status = 'in_progress';
    io.to(`rider:${ride.riderId}`).emit('ride:status', ride);
  });

  // Trip complete
  socket.on('ride:complete', ({ rideId }) => {
    const ride = activeRides.get(rideId);
    if (!ride) return;
    ride.status = 'completed';
    const driver = drivers.get(ride.driverId);
    if (driver) driver.status = 'available';
    io.to(`rider:${ride.riderId}`).emit('ride:status', ride);
    io.emit('driver:update', driver);
  });
});

// REST test endpoints
app.get('/health', (req, res) => res.json({ ok: true }));

// Surge pricing demo: demand/supply by geohash bucket
app.get('/surge', (req, res) => {
  const { lat = 12.9716, lng = 77.5946, precision = 6 } = req.query;
  const hash = Geo.geohash(parseFloat(lat), parseFloat(lng), parseInt(precision));
  let demand = 0, supply = 0;
  for (const r of riders.values()) if (Geo.geohash(r.lat, r.lng, precision) === hash && r.status === 'searching') demand++;
  for (const d of drivers.values()) if (Geo.geohash(d.lat, d.lng, precision) === hash && d.status === 'available') supply++;
  const surge = supply === 0 ? 3.0 : Math.min(3.0, 1.0 + Math.max(0, demand - supply) * 0.25);
  res.json({ hash, demand, supply, surge });
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

// Optional simulator
if (process.env.SIM === '1') {
  startDriverSimulator({ count: 30 });
}