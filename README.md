# next-train-home
## Weather panel

The panel under the alerts shows conditions at the selected station: temperature, feels-like, sky, precipitation, wind speed and direction, and today's high and low. Below that, a strip alternates every 12 seconds between the next 6 hours and the next 4 days; tapping Hourly or Daily keeps that view.

Data comes from [Open-Meteo](https://open-meteo.com), which is free for non-commercial use and needs no API key. `/api/weather` rounds coordinates to about 1 km and caches each answer for 15 minutes, so the app makes at most 96 upstream requests a day per station however many screens are open (the free limit is 10,000 a day).
