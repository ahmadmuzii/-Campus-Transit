# Campus Transit

Web Technologies · FA24-BSE-068

A student map, driver controls, live dashboard and route editor for a campus bus service. The Lahore map has 107 stops, 15 routes and one simulated bus per route.

## Lahore routes

- Choose **All Lahore routes** for the network or select one line to see its stops in order. Tap a stop to view up to three upcoming arrivals. Use **Fit map** to return to the selected route.
- In Driver, select the same bus. **Upcoming stops** shows the remaining stops up to the destination. Expand **Full route from first stop** to see the inbound sequence. The simulator reverses at each end. Student arrivals after a reversal are marked “After turnaround”.
- R1 through R11, including R9A, use the stop sequence and intervals from the Morning sheet of the [CUI Lahore Fall 2026 transport schedule](https://lahore.comsats.edu.pk/downloads/BusRoutesSemesterFall2026.xlsx), linked on the [university transport page](https://lahore.comsats.edu.pk/new/transport). Names are standardized and shared stops are combined.
- Three additional demo routes serve Bahria Town and Lake City, the airport and DHA Phase 6, and Liberty and the Expo Centre. These are examples for the project.
- Pin locations are approximate. Bus IDs, current positions, departure offsets, crowd levels, turnaround trips and ETAs are simulated. Use the campus schedule for real travel.
- Road shapes in public/roads.json were calculated using [OSRM](https://project-osrm.org/) with map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the ODbL. They approximate driving paths between pins. Return trips retrace these shapes for the demo. The app needs no routing API key.

## Existing installations

Start this version in a new folder. It uses runtime-lahore.json and a separate transit:lahore Redis key. Previous campus-only data, custom edits and logs stay in their original files or keys and are not imported.

## Run on Windows

Install Node.js 24. Extract the ZIP and open the folder containing package.json in VS Code. Run these commands in the terminal.

```powershell
npm ci
npm start
```

Visit [localhost on port 3000](http://localhost:3000). Keep the terminal open. The HTML files need the running Node server. The first install needs internet. Map tiles also use the internet, but route lines and vehicle markers work without them.

| Page | Local code | Purpose |
| --- | --- | --- |
| Student map | None | Select a stop, click a bell or find a bus |
| Dashboard | admin068 | View delays and trip history, change crowd levels |
| Driver | driver068 or admin068 | Start or end a trip, pause for traffic, update crowd or share GPS |
| Routes | admin068 | Create and edit stops, routes and travel times |

The codes protect changes. Pages and bus positions are visible to anyone who can open the site. These shared codes are for a classroom demo. Use individual staff accounts and access controls before considering real fleet use.

Local changes are stored in runtime-lahore.json. Stop the server with Ctrl+C and rename this file to keep a backup and restart with the sample data. To run the six checks, use `npm test`.

## Deploy on Vercel

1. Put the extracted project in a GitHub repository. Keep package.json, vercel.json, api, backend, scripts and public together at the project root. Skip node_modules, runtime-lahore.json, .env and .vercel. The included .gitignore handles these when you use Git.
2. Import the repository in Vercel. Set the root to the folder containing package.json. Select **Other** for the framework and Node.js **24.x**. Keep Fluid compute enabled. The project config runs `npm run build` and serves public. Use the default npm install step or `npm ci`.
3. Under project environment variables, set **ADMIN_CODE** and **DRIVER_CODE** to different, private values. The local demo codes are disabled on Vercel. Keep credentials out of public files and Git.
4. Connect **Upstash for Redis** from Vercel Marketplace to this project. Use the default variable prefix. The app reads KV_REST_API_URL and KV_REST_API_TOKEN. A manually configured database can use UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN instead. Use a read/write token. Choose the deployment environments where you intend to test.
5. Deploy or redeploy after connecting storage and saving the codes. A deployment without the Redis connection will show “Storage offline”. The first request creates the sample data. Production and preview use separate Redis keys. Preview deployments sharing the same database share their sample state.
6. Open /api/state on the deployed domain and check for 15 buses. Open the map and driver page on two devices. Change a crowd level, then confirm that the map updates. Use HTTPS for phone GPS.

## Notes

- Local JSON and Redis hold the same data structure. The most recent 500 ended trips are retained. Reports use Pakistan time.
- GPS is optional. Enable it only with permission to display the location publicly. The server keeps the latest fix, uses it for 30 seconds, and clears it when you switch back to the simulator or end the trip. A closed tab stops sending updates but may leave the last fix in storage. Trip history contains no GPS coordinates.
- The simulator follows stored road shapes. New or moved stops use straight connections until a matching road shape is provided. GPS estimates use the nearest segment. Off-route readings appear on the map without ETAs. A route edit applies to active buses immediately.
- See VIVA.md for a demonstration and the calculations.

## References

[WebSockets on Vercel](https://vercel.com/docs/functions/websockets) · [Upstash integration](https://upstash.com/docs/redis/howto/vercelintegration) · [Leaflet](https://leafletjs.com/) · [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Socket.IO](https://socket.io/) · [Chart.js](https://www.chartjs.org/)
