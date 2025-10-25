import { io as Client } from 'socket.io-client';

export function startDriverSimulator({ count = 20, center = [12.9716, 77.5946], radiusKm = 3 }) {
  for (let i = 0; i < count; i++) {
    const id = `drv_${i+1}`;
    const socket = Client('ws://localhost:8080');

    function randOffset() { // ~uniform in circle
      const r = Math.sqrt(Math.random()) * radiusKm;
      const t = Math.random() * Math.PI * 2;
      const dLat = (r / 111);
      const dLng = (r / (111 * Math.cos(center[0] * Math.PI/180)));
      return [center[0] + dLat*Math.cos(t), center[1] + dLng*Math.sin(t)];
    }

    let [lat, lng] = randOffset();

    socket.on('connect', () => {
      socket.emit('driver:hello', { id, lat, lng, rating: 4.5 + Math.random()*0.5, speedKmph: 25 + Math.random()*15 });
    });

    setInterval(() => {
      // small random walk
      lat += (Math.random()-0.5) * 0.001;
      lng += (Math.random()-0.5) * 0.001;
      socket.emit('driver:loc', { id, lat, lng });
    }, 1000);
  }
}