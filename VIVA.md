# Campus Transit viva

## My introduction

“I built a campus bus tracker using HTML, CSS and JavaScript. Students choose a stop and see the next buses. I used Node.js and Express for the API. Socket.IO sends new positions every three seconds. A simulator lets me show 15 moving buses without needing 15 phones.”

## Two-minute demonstration

1. Open Student map, Driver and Dashboard in separate tabs. Choose COMSATS Lahore to see the next three arrivals, then filter to R1 for bus 101. Click a bus to show its route and crowd level.
2. Open Driver and choose bus 101. Note the **second** stop under Upcoming stops. Select that stop on the student map and click the bell beside 101. The banner appears immediately if it is still two stops away. Otherwise check the current second stop again.
3. Enter the driver code and change the crowd to High. Show the change in the map and dashboard. Pause for traffic to stop the marker, then resume.
4. Show bus 205 on the dashboard. It started seven minutes late. A delay of exactly five minutes does not trigger an alert.
5. End a trip. The active count falls, a record appears in history and the current hour gains a completed trip. Start the bus again to restore service.
6. In Routes, choose a route and change the minutes for one leg. Save with the admin code and show the new one-way duration. To assign a new route, end a trip first and then choose it in Driver.

## Where the code lives

| File | What to explain |
| --- | --- |
| api/live.js | Creates the HTTP server, opens Socket.IO and sends positions every three seconds |
| api/transit.js | Handles REST requests, checks the staff code and returns JSON |
| backend/simulator.js | Finds the bus between stops, calculates ETAs and checks GPS freshness |
| backend/controls.js | Validates changes and records a trip when it ends |
| backend/store.js | Reads and saves data in a local JSON file or Redis |
| backend/campus.json | Supplies 15 buses, 15 Lahore routes and 107 stops |
| public/js/path.js | Uses the same road coordinates for the map, simulated movement and GPS estimates |
| public/js/common.js | Shares navigation, fetch requests and the socket connection across the pages |
| public/js/student.js and map.js | Calculate the arrival list order, handle alerts and display Leaflet markers |
| public/js/admin.js | Groups completed trips by hour and draws Chart.js graphs |
| public/js/driver.js and routes.js | Read form controls and send changes to the server |

## Questions I can answer

**How does the bus move?** I subtract the start time and any traffic holds from the current time. The one-way duration tells me when the bus reaches the end. It then follows the stops in reverse order. For a two-minute leg, 30 seconds means the bus is a quarter of the way along the stored road path.

**How do I calculate ETA?** I add the remaining time on the current leg to the travel times before the selected stop. For example, 40 seconds left plus a two-minute leg gives 2 minutes 40 seconds. The screen rounds up to 3 minutes. “Due” means one minute or less. The page shows up to three active buses that serve the stop.

**How does a delay work?** The driver enters the departure delay. The server uses it to set the scheduled start. It adds time spent paused in traffic. An alert appears when the total is over five minutes. During a hold, ETAs assume the bus leaves now.

**Why use both REST and Socket.IO?** GET /api/state loads data. POST /api/buses, /api/stops and /api/routes save changes. Socket.IO pushes state to open pages. If the connection drops, the browser fetches updates until it reconnects.

**Why use Redis on Vercel?** Two requests can reach different server instances. They need the same stored trip and route data. Redis holds one shared JSON record. The server checks for another write before replacing it. Locally, one Node process uses runtime-lahore.json.

**What is a trip?** It starts when the driver starts service and ends when the driver presses End trip. A bus can complete multiple return journeys during one trip.

**What can the project estimate?** The timetable gives minutes per segment. The simulator does not predict real traffic. A driver can pause for a delay or use a phone to send actual coordinates.
