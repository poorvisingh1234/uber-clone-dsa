# Uber Clone – Minimal Full-Stack (with DSA Matching)

## What this demonstrates
- KD-Tree nearest neighbors (spatial index)
- Min-heap for ETA prioritization
- Haversine distance, simple GeoHash surge estimator
- Realtime updates via Socket.IO

## Run (local)
```bash
# Terminal 1 – server
cd server
npm install
# optional: start with driver simulator
set SIM=1
npm start

# or without simulator
npm start

# Terminal 2 – client
# Open client/index.html in your browser, or serve statically:
npx http-server ../client -p 5500
# then open http://localhost:5500
```

<!-- 
cd C:\Users\KIIT\Downloads\uber-clone-dsa-2\uber-clone-dsa\client
Start a local server with http-server:

npx http-server . -p 5500
Open in your browser:
http://localhost:5500 -->

## Notes
- Everything is in-memory for simplicity (no DB required).
- The matching algorithm uses KD-Tree + Min-Heap on estimated ETA (distance/speed) with rating tie-break.
- The `/surge` endpoint shows a toy surge multiplier using GeoHash buckets.