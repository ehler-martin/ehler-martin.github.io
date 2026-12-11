# Vienna temperature snapshot

`weather-2025-07-14.csv` is an unchanged API response from **GeoSphere Austria, Station Data v2 (1 h)**, retrieved on 11 December 2026.

- Dataset: https://data.hub.geosphere.at/en/dataset/klima-v2-1h
- License: Creative Commons Attribution 4.0 International
- Variable: `tl`, 2 m air temperature in °C; `tl_flag`, data quality flag
- Window: 14 July 2025, 06:00–18:00 UTC, inclusive
- Stations: 105, 106, 107, 4115, 5802, 5925, 5935 and 5972
- Query: `https://dataset.api.hub.geosphere.at/v1/station/historical/klima-v2-1h?parameters=tl,tl_flag&station_ids=105,106,107,4115,5802,5925,5935,5972&start=2025-07-14T06:00&end=2025-07-14T18:00&output_format=csv`

All 104 rows in this snapshot have quality flag 10 (automatically checked). The approximate station coordinates in `assets/weather-lab.js` are taken from the same dataset's station metadata. The page labels its spatial drawing as a simplified transect, not an actual weather forecast.
