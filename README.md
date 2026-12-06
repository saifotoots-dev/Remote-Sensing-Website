# Canada Explorer

Explore Canadian natural hazards and ask the assistant to set up a before-and-after satellite map. The four category tabs contain dated Canadian records. Chat can also look up named events elsewhere in the world.

## Run in Google Colab

1. Extract `canada-explorer-fast-imagery.zip` on your computer and open the included `Canada_Explorer_Colab.ipynb` using **File > Upload notebook** in Google Colab. Keep the ZIP for step 3. [Open Google Colab](https://colab.research.google.com/)
2. For Gemini, add your API key to Colab's **Secrets** panel as `GEMINI_API_KEY` and enable **Notebook access**. The launch cell defaults to Gemini 4 Hydrogen. Set `GEMINI_MODEL` to `gemini-4-neon` in the launch cell if your Gemini API project is on the paid tier. The Project Guide supports map comparisons without a key. [Create a Gemini API key](https://aistudio.google.com/apikey) · [Gemini 4 Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen) · [Gemini 4 Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon)
3. Choose **Runtime > Run all**. When the upload cell prompts you, select `canada-explorer-fast-imagery.zip`. The website appears below the launch cell. A CPU runtime is sufficient.

Google AI Plus includes 50 monthly Colab compute units for eligible subscribers. Use the same Google account in Colab to apply the benefit. The Gemini API has its own quotas and billing, and Plus includes no premium developer credits. Hydrogen supports text and imagery on the API's free tier. [Google AI Plus benefits](https://support.google.com/googleone/answer/16882689?hl=en) · [Colab FAQ](https://research.google.com/colaboratory/faq.html#colab-and-google-ai-plans) · [Google Developer Program benefits](https://developers.google.com/profile/help/benefits?hl=en#premium-benefits) · [Hydrogen pricing](https://aistudio.google.com/docs/models/gemini-4-hydrogen#pricing)

## Compare an event

Ask **Show me a before and after for the 2024 Jasper Wildfire Complex in Jasper National Park.** The map automatically moves to the study area and opens a side-by-side comparison. It checks Sentinel-2 imagery near July 20 and August 19, 2024, and checks MODIS dates if the scenes fail to load. The legend and date labels identify the imagery actually displayed. A bundled Natural Earth backdrop provides land and lake outlines during loading and where the satellite images have gaps. [Natural Earth terms of use](https://www.naturalearthdata.com/about/terms-of-use/)

Choose **Wildfire**, **Flood**, **Earthquake**, or **Tornado** above the map. Each tab lists events newest first. Filter by place or year, then click a row. The event opens directly in the map pane, and the assistant chat shows its history and sources. Under **Flood**, search for **Sumas** to compare the November 2021 and December 2025 events separately. In chat, a yearless request for the Sumas Prairie flood opens the November 2021 event.

For an unlisted event, try **Show me before and after the 2011 Christchurch earthquake**. With a Gemini key, the assistant can use Google Search to establish an event’s date and affected locality, then geocode that locality. A keyless lookup uses Wikipedia search and Wikidata event records with coordinates and a day-level date. If evidence is ambiguous or services are unavailable, the chat explains what it could establish. [Gemini search grounding](https://ai.google.dev/gemini-api/docs/google-search) · [Wikidata data access](https://www.wikidata.org/wiki/Wikidata:Data_access)

The Explorer checks cloud conditions for each optical image. It aims for 10% or less over the study area, expands the search when needed, and keeps the observations on opposite sides of a dated event. Available estimates appear with the period dates. The preselected Jasper Sentinel-2 card shows scene-level cloud cover. The event lists require a date after the start of the site's February 24, 2000 imagery archive. You can ask the assistant about older records. You can adjust the dates or switch to Swipe in **Map controls**.

Switch imagery from the map’s **Imagery layers** button or the dataset picker in **Map controls**. Daily optical layers check local cloud data. NDVI uses monthly composites, radar works through clouds, and the hotspot product shows detected heat sources. You can still set either date manually. The legend describes the imagery currently displayed. If a scene fails to load, the picker returns to the layer on the map and offers **Retry**. Use **Assistant** to open or close the dock, and expand **Sources** beneath a chat reply to see its citations and imagery links.

## Imagery layers

The national view starts with VIIRS NOAA-20 true colour. The grouped menu includes MODIS and VIIRS daily optical imagery, NOAA-20 thermal anomaly detections, MODIS Terra snow cover and monthly NDVI. Hotspot marks indicate dated thermal detections and are not fire perimeters. [NASA FIRMS GIBS products](https://firms.modaps.eosdis.nasa.gov/content/tutorials/gibs/) · [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/)

Select a place, draw a local study area, or open a disaster before choosing an event scene. Automatic selection checks a wider window based on the sensor and can use local quality masks to skip heavily obscured optical scenes. Manually entered dates use the nearest compatible acquisitions within seven days. The map labels each period with its actual acquisition date and sensor. Use Single to inspect A, or Swipe and Side by side to compare the two acquisitions. For NBR, set A before the event and B after it, then use the dNBR option to display A minus B over the valid overlap. NDWI uses the green and near-infrared bands. NBR uses near-infrared and shortwave infrared. These indices show spectral differences. Local interpretation is needed to assess damage and burn severity. [USGS NBR](https://www.usgs.gov/landsat-missions/landsat-normalized-burn-ratio) · [Earth Search](https://earth-search.aws.element84.com/v1) · [Planetary Computer](https://planetarycomputer.microsoft.com/catalog)

The scene processor reads just the selected area from public Cloud Optimized GeoTIFFs. It sends the finished colours as a lossless, map-aligned display image and reuses recently prepared comparisons when you switch layers or views. A new scene can take longer while the public archive is queried and processed. Optical indices use Sentinel-2 or Landsat surface reflectance with quality masks. SAR uses Sentinel-1 terrain-corrected backscatter, where dark returns can include smooth water or radar shadow. Local coverage, resolution and scene availability vary. High-resolution layers require the Python app and its dependencies.

Under **Radar Change**, VH compares event-period backscatter with the baseline. The VV repeat uses two passes before a dated event to show the background variability. In Swipe or Side by side, A shows baseline backscatter and B shows the difference. In Single, the map shows the difference over the valid overlap. For Hubbard Glacier the automatic selections use November 28 and December 10, 2025 for VH, and November 16 and 28 for VV. Both products require matched Sentinel-1 viewing geometry and display change in decibels. [Copernicus Sentinel-1 RTC](https://documentation.dataspace.copernicus.eu/Data/Sentinel1.html)

The McDougall Creek case study displays a saved dNBR made from several Sentinel-2 observations per period. The Explorer uses one acquisition per period. Choose **Show dNBR in Period B** to see the change for that pair. The pale backdrop gives context where water, obstructed pixels or missing imagery were masked. [McDougall Creek case-study methods](site/case-studies/index.html)

The category lists combine project selections, sourced recent additions and geolocated Canadian records from Public Safety Canada’s **Canadian Disaster Database, 2022 English extract**. Database dates and points represent the reported starts and locations, which can cover a whole region. The sources and study areas for the recent additions are listed in `recent_disaster_catalog.json`. Open-ended web lookup can find events beyond the catalogue. Contains information licensed under the Open Government Licence – Canada. [Canadian Disaster Database](https://open.canada.ca/data/en/dataset/1c3d15f9-9cfa-4010-8462-0d67e493d9b9) · [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada)

Colab's port preview sends questions in the request URL. Use public project questions in the preview. The preview is for the notebook runner while the runtime is connected. If it appears blank, verify the connection and check Colab's browser settings. [Colab port preview](https://colab.research.google.com/notebooks/snippets/advanced_outputs.ipynb) · [Colab browser guidance](https://research.google.com/colaboratory/faq.html)

To reload after changing a secret, rerun the launch cell. To stop the server, run `stop_canada_explorer()` in a new cell.

## Ask about the current view

Use **Read the colours** or **Compare A/B** to ask about the visible map, or type a question such as **What am I seeing on the right?** With Gemini enabled, the assistant uses the imagery to describe visible changes in plain language and can suggest a layer that helps check what changed. It uses matching map areas for explicit A/B questions. When imagery is unavailable, the assistant uses the event record, legend, and dates to explain what to look for. [Gemini image understanding](https://ai.google.dev/gemini-api/docs/image-understanding)

With a disaster open, ask **How large was this fire?**, **What caused it?** or **When were residents allowed to return?** The assistant checks the selected event's record and links to its sources. If the record lacks the detail, a configured Gemini model with Search access can look for published evidence about that event. [Gemini search grounding](https://ai.google.dev/gemini-api/docs/google-search)

## Run locally

From the extracted folder, use Python 3.10 or later. The Colab launcher installs Pillow, NumPy, and Rasterio when needed. To run locally, install them before starting the app.

```text
python -m pip install Pillow numpy rasterio
python app.py --host 127.0.0.1 --port 8000 --colab
```

Open Canada Explorer on localhost. To enable Gemini locally, set `GEMINI_API_KEY` in the environment before starting the server. The default model is Gemini 4 Hydrogen, and `GEMINI_MODEL` can select another supported model. Keep API keys in the runtime or operating system environment. Gemini mode sends the question, recent conversation and relevant project context to Google's API. The Project Guide provides answers when the API is unavailable. [Local workspace](http://127.0.0.1:8000/) · [Gemini API keys](https://ai.google.dev/gemini-api/docs/api-key)

## Hosting

The workspace, chat, and comparison controls are written in Python. Brython runs the browser-side Python alongside the existing Leaflet maps. The browser runtime, original map assets, and case-study data ship with the ZIP. Cloudflare Pages can serve the static assets. The full site with chat requires a running Python web service. The Colab notebook provides a temporary interactive preview.
