/* Canada Explorer: dated public imagery and synchronized map comparisons. */
'use strict';
const $ = id => document.getElementById(id === 'dataset' ? 'imagery-layer' : id);
const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/';
const GIBS_WMS = 'https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi';
const DATASETS = {
 viirs:{
  id:'VIIRS_NOAA20_CorrectedReflectance_TrueColor',name:'VIIRS NOAA-20',min:'2018-01-05',zoom:9,ext:'jpeg',
  resolution:'500 m',frequency:'Daily',palette:'true',title:'True colour',swatch:'viirs',
  description:'Natural-colour NOAA-20 imagery for broad-area orientation. MODIS provides 250 m displays with some coarser native channels.'
 },
 terra:{
  id:'MODIS_Terra_CorrectedReflectance_TrueColor',name:'MODIS Terra',min:'2000-02-24',zoom:9,ext:'jpeg',
  resolution:'250 m',frequency:'Daily',palette:'true',title:'True colour',swatch:'natural',
  description:'Morning natural-colour view for land, water, snow, smoke and clouds. Visible channels include coarser native measurements.'
 },
 aqua:{
  id:'MODIS_Aqua_CorrectedReflectance_TrueColor',name:'MODIS Aqua',min:'2002-07-03',zoom:9,ext:'jpeg',
  resolution:'250 m',frequency:'Daily',palette:'true',title:'True colour',swatch:'aqua',
  description:'Afternoon natural-colour view. Compare with a Terra pass to see how cloud, smoke and shadows changed over the day.'
 },
 falsecolor:{
  id:'MODIS_Terra_CorrectedReflectance_Bands721',name:'MODIS Terra · bands 7-2-1',min:'2000-02-24',zoom:9,ext:'jpeg',
  resolution:'250 m display',frequency:'Daily',palette:'false',title:'False colour · 7–2–1',swatch:'false-colour',
  description:'Shortwave infrared, near infrared and red distinguish water, vegetation and possible burn scars. The SWIR input is coarser.'
 },
 hotspots:{
  id:'VIIRS_NOAA20_Thermal_Anomalies_375m_All',name:'VIIRS NOAA-20 · thermal anomalies',min:'2020-01-01',
  zoom:8,ext:'png',wms:true,resolution:'375 m',frequency:'Daily',palette:'hotspots',title:'Active fire hotspots',swatch:'fire',
  description:'Day and night thermal detections appear as red points on a dark reference map. Other heat sources can also trigger detections.'
 },
 nbr:{
  name:'Sentinel-2 / Landsat',min:'2013-04-11',scene:true,resolution:'20–30 m',frequency:'Event scene',
  palette:'nbr',title:'Normalized Burn Ratio',swatch:'burn',
  description:'A and B show separate NBR images. Use Show dNBR in Period B to see where NBR changed between dates.'
 },
 ndwi:{
  name:'Sentinel-2 / Landsat',min:'2013-04-11',scene:true,resolution:'10–30 m',frequency:'Event scene',
  palette:'ndwi',title:'Water index · NDWI',swatch:'water',
  description:'The green and near-infrared reflectance ratio highlights possible surface water. Compare matched optical scenes to assess change.'
 },
 sar:{
  name:'Sentinel-1 · RTC',min:'2014-10-01',scene:true,resolution:'10 m grid',frequency:'Event scene',
  palette:'sar',title:'Radar backscatter',swatch:'radar',
  description:'C-band radar observes through clouds and darkness. Smooth open water often appears dark, and radar shadow can look similar.'
 },
 'sar-vh-difference':{
  name:'Sentinel-1 · VH',min:'2014-10-01',scene:true,radarDifference:true,resolution:'10 m grid',frequency:'Event scene',
  palette:'sar-change',title:'VH backscatter difference',swatch:'radar-change',
  description:'Subtracts baseline VH backscatter from the comparison on the same radar track. The colours show the change in dB.'
 },
 'sar-vv-repeat':{
  name:'Sentinel-1 · VV',min:'2014-10-01',scene:true,radarDifference:true,resolution:'10 m grid',frequency:'Event scene',
  palette:'sar-change',title:'Pre-event VV repeat difference',swatch:'radar-change',
  description:'Uses two passes before the selected event to show how much VV backscatter varied ahead of it.'
 },
 ndsi:{
  id:'MODIS_Terra_NDSI_Snow_Cover',name:'MODIS Terra · NDSI snow cover',min:'2000-02-24',zoom:8,ext:'png',
  resolution:'500 m',frequency:'Daily',palette:'ndsi',title:'Snow & ice cover · NDSI',swatch:'snow',
  description:'NASA’s optical snow-cover index helps track seasonal snow and ice. Cloud, darkness and no-decision pixels have separate classes.'
 },
 ndvi:{
  id:'MODIS_Terra_L3_NDVI_Monthly',name:'MODIS Terra · NDVI',min:'2000-03-01',zoom:7,ext:'png',
  resolution:'1 km',frequency:'Monthly',palette:'ndvi',title:'Vegetation index',swatch:'vegetation',
  description:'Monthly normalized difference vegetation index. Higher values generally indicate greener vegetation. Compare the same season for recovery.'
 },
 sentinel:{
  name:'Sentinel-2 true colour',min:'2015-06-23',scene:true,resolution:'10 m',frequency:'Event scene',
  palette:'true',title:'Sentinel-2 true colour',swatch:'optical',
  description:'Local 10 m optical imagery for event-scale detail under clear skies.'
 }
};
const CANADA_BOUNDS = [[41.67,-141.01],[83.12,-52.64]];
const state = {mode:'swipe',active:null,places:[],boundary:null,roi:null,roiName:'All of Canada',layers:{a:null,b:null},selections:[],highres:{a:null,b:null},drawing:false,drawStart:null,drawPreview:null,applySequence:0,eventPair:null,eventRequestMode:null};
var maps = {};
let syncing = false;
let toastTimer;
let comparisonTimer;
let archiveRequest;
let dateTargets;
let automaticDates=false;
let retryChoice;
let referenceLand;
const archiveDates=new Map(), recommendedDates=new Map(), sceneManifests=new Map();
function cached(cache,key){
 const entry=cache.get(key);
 if(!entry)return;
 cache.delete(key);
 if(Date.now()>entry.expires)return;
 cache.set(key,entry);
 return entry.value;
}
function remember(cache,key,value,limit=24){
 cache.set(key,{value,expires:Date.now()+12*60*1000});
 if(cache.size>limit)cache.delete(cache.keys().next().value);
}
const dateFormat = d => new Intl.DateTimeFormat('en-CA',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const monthFormat = d => new Intl.DateTimeFormat('en-CA',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const dateLabel = (date,dataset) => dataset==='ndvi'?monthFormat(date):dateFormat(date);
const addDays = (iso,days) => {const d = new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const today = () => new Date().toISOString().slice(0,10);
const normalizeDate = (iso,key) => key==='ndvi'?iso.slice(0,7)+'-01':iso;
function status(message,error=false){
 $('status').textContent=message;$('status').classList.toggle('error',error);
 if(error&&!state.active&&!state.highres.a&&!state.highres.b){
  $('legend-text').textContent='Undated reference cartography';
  for(const period of ['a','b']){
   const label=$('map-date-'+period);
   if(label.textContent==='Pending')label.textContent='Unavailable';
  }
 }
}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,6500);}
async function fetchTimed(url,timeout=20000,requestedSignal){
 const deadline=AbortSignal.timeout(timeout);
 const signal=requestedSignal&&AbortSignal.any?AbortSignal.any([requestedSignal,deadline]):deadline;
 const response=await fetch(url,{signal});
 if(!response.ok)throw new Error('The data provider returned '+response.status+'.');
 return response;
}
function referenceStyle(feature,light){
 const colours=light?{land:'#ecebe6',water:'#c5cbd2'}:{land:'#3b424c',water:'#272a2f'};
 return {stroke:false,fillColor:feature.properties.water?colours.water:colours.land,fillOpacity:1};
}
function studyOutline(light){
 return light?{color:'#6f6148',fillColor:'#867448'}:{color:'#d5e9a9',fillColor:'#d6edaf'};
}
function makeMap(id){
 const m=L.map('map-'+id,{zoomControl:false,attributionControl:true,minZoom:2,maxZoom:15,worldCopyJump:false,maxBounds:[[-85.04,-190],[85.04,190]],maxBoundsViscosity:.8,zoomSnap:.25,preferCanvas:true});
 const reference=m.createPane('reference');reference.style.zIndex=210;reference.style.pointerEvents='none';
 referenceLand??=fetchTimed('data/reference-land.geojson').then(response=>response.json());
 referenceLand.then(data=>{
  m.referenceLandLayer=L.geoJSON(data,{
   pane:'reference',interactive:false,attribution:'Reference: <a href="https://www.naturalearthdata.com/">Natural Earth</a>',
   style:feature=>referenceStyle(feature,m.getContainer().classList.contains('burn-context'))
  }).addTo(m);
 }).catch(()=>{/* The neutral map background remains available. */});
 m.createPane('satellite');m.getPane('satellite').style.zIndex=250;
 m.createPane('context');m.getPane('context').style.zIndex=450;m.getPane('context').style.pointerEvents='none';
 // Labels are reference cartography, not dated observations.
 L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{pane:'context',maxZoom:15,maxNativeZoom:13,opacity:.7,noWrap:true,attribution:'Labels: Esri, HERE, Garmin, USGS'}).addTo(m);
 m.on('move',()=>{if(syncing)return;syncing=true;const other=maps[id==='a'?'b':'a'];if(other)other.setView(m.getCenter(),m.getZoom(),{animate:false});syncing=false;});
 m.on('mousemove',e=>{$('map-coordinates').textContent=`${Math.abs(e.latlng.lat).toFixed(3)}°${e.latlng.lat>=0?'N':'S'}  ${Math.abs(e.latlng.lng).toFixed(3)}°${e.latlng.lng>=0?'E':'W'}`;if(state.drawing&&state.drawStart)previewArea(e.latlng);});
 m.on('click',e=>{if(!state.drawing)return;if(!state.drawStart){state.drawStart=e.latlng;$('area-hint').textContent='Now click the opposite corner. Escape cancels.';}else finishArea(e.latlng);});
 return m;
}
function showCanada(){cancelDrawing();maps.a.fitBounds(CANADA_BOUNDS,{padding:[25,80],animate:false});if(!state.roi)$('area-label').textContent='All of Canada';}
function updateMode(mode){
 const previous=state.mode;
 const center=maps.a.getCenter(),zoom=maps.a.getZoom();state.mode=mode;
 $('map-workspace').classList.toggle('split-mode',mode==='split');$('map-workspace').classList.toggle('single-mode',mode==='single');
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 $('bar-title').textContent=mode==='swipe'?'Swipe comparison':mode==='split'?'Linked maps · pan either view':'Single view · Period A';
 $('swipe-control').hidden=mode!=='swipe';
 syncing=true;Object.values(maps).forEach(m=>{m.invalidateSize({pan:false});m.setView(center,zoom,{animate:false});});syncing=false;
 for(const p of ['a','b'])if(p==='a'||mode!=='single')state.highres[p]?.layer.redraw?.();
 updateImageryLegend();
 updateSwipe();
 updateEventControls();
 if(previous!==mode&&DATASETS[$('dataset').value]?.scene){
  const pendingPair=state.eventRequestMode&&state.eventRequestMode!=='single';
  const paired=state.eventPair?.periods.b;
  const useDifference=DATASETS[$('dataset').value].radarDifference;
  if((useDifference&&(previous==='single'||mode==='single'))||
     (previous==='single'&&!paired&&!pendingPair)||(mode==='single'&&pendingPair))queueComparison();
 }
}
function updateSwipe(){if(state.mode!=='swipe')return;const v=$('swipe').value;$('map-b').style.clipPath=`inset(0 0 0 ${v}%)`;$('swipe-line').style.left=v+'%';}
function updateDataset(){
 const key=$('dataset').value,d=DATASETS[key];$('dataset-resolution').textContent=d.resolution;$('dataset-frequency').textContent=d.frequency;$('dataset-description').textContent=d.description;
 for(const p of ['a','b']){$('date-'+p).min=d.min;$('date-'+p).max=today();}
 $('date-hint').textContent=key==='ndvi'?'This layer compares full months. You can change either month.':
  'Changing layers finds suitable dates. You can also set dates here.';
}
function tileUrl(d,date){
 if(d.wms){
  const params=new URLSearchParams({service:'WMS',request:'GetMap',version:'1.1.1',srs:'EPSG:3857',
   layers:d.id,styles:'',format:'image/png',transparent:'true',width:'256',height:'256',time:date});
  return GIBS_WMS+'?'+params+'&bbox={bbox}';
 }
 return `${GIBS}${d.id}/default/${date}/GoogleMapsCompatible_Level${d.zoom}/{z}/{y}/{x}.${d.ext}`;
}
async function dateAvailable(d,date,signal){
 const monthly=d.frequency==='Monthly';
 const key=d.id+':'+date;
 const known=cached(archiveDates,key);
 if(known!==undefined)return known;
 const params=new URLSearchParams({SERVICE:'WMTS',REQUEST:'DescribeDomains',VERSION:'1.0.0',LAYER:d.id,TILEMATRIXSET:'GoogleMapsCompatible_Level'+d.zoom,TIME:monthly?'all':date+'/'+date});
 // GIBS requires a literal slash in TIME; percent-encoded slashes return HTTP 400.
 const xml=await(await fetchTimed(GIBS+'wmts.cgi?'+params.toString().replace(/%2F/gi,'/'),20000,signal)).text();
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 if(doc.querySelector('parsererror')||doc.getElementsByTagNameNS('*','Exception').length)throw new Error('NASA could not verify this product date. Please retry.');
 const size=doc.getElementsByTagNameNS('*','Size')[0];
 if(!size)throw new Error('NASA returned an unexpected availability response. Please retry.');
 // Monthly DescribeDomains drops the lower bound when TIME is filtered. Read its small complete domain.
 let available;
 if(monthly){
  const domains=Array.from(doc.getElementsByTagNameNS('*','Domain')).flatMap(n=>n.textContent.trim().split(','));
  available=domains.some(part=>{const [start,end,interval]=part.trim().split('/');if(!end)return start===date;return interval==='P1M'&&date>=start&&date<=end&&date.endsWith('-01');});
 }else available=Number(size.textContent)>0;
 if(available)remember(archiveDates,key,true,48);
 return available;
}
function createNationalLayer(dataset,date){
 const options={
  pane:'satellite',maxNativeZoom:dataset.zoom,maxZoom:15,minZoom:0,noWrap:true,tileSize:256,
  bounds:[[-85,-180],[85,180]],crossOrigin:'anonymous',
  attribution:'Imagery: <a href="https://nasa-gibs.github.io/gibs-api-docs/">NASA GIBS</a>'
 };
 // The transparent NASA WMS raster preserves the source's red VIIRS detections.
 if(dataset.wms){
  return L.tileLayer.wms(GIBS_WMS,{
   ...options,layers:dataset.id,format:'image/png',transparent:true,version:'1.1.1',time:date
  });
 }
 return L.tileLayer(tileUrl(dataset,date),options);
}
function setupQuickLayers(dataset,layers){
 const toggle=layers.querySelector('summary');
 const choices=layers.querySelector('.layer-choices');
 for(const group of dataset.querySelectorAll('optgroup')){
  const section=document.createElement('div');
  section.className='layer-category';
  const heading=document.createElement('h3');
  heading.textContent=group.label;
  section.appendChild(heading);
  for(const option of group.querySelectorAll('option')){
   const button=document.createElement('button');
   button.type='button';
   button.dataset.layer=option.value;
   button.setAttribute('aria-pressed','false');
   const swatch=document.createElement('i');
   swatch.className='layer-key '+DATASETS[option.value].swatch;
   swatch.setAttribute('aria-hidden','true');
   const title=document.createElement('span');
   const [purpose,detail]=option.textContent.split(' – ');
   title.textContent=purpose;
   const name=document.createElement('small');
   name.textContent=detail;
   title.appendChild(name);
   button.append(swatch,title);
   button.addEventListener('click',()=>{
    if(dataset.value!==option.value){
     dataset.value=option.value;
     dataset.dispatchEvent(new Event('change'));
    }
    layers.open=false;
    toggle.focus();
   });
   section.appendChild(button);
  }
  choices.appendChild(section);
 }
}
function displayedProduct(period){
 const highres=state.highres[period];
 if(highres){
  const product=highres.product;
  const metadata=DATASETS[product.key]||DATASETS.nbr;
  return {period,palette:product.key==='dnbr'?'dnbr':metadata.palette,title:metadata.title,...product};
 }
 if(!state.active||DATASETS[state.active.key]?.scene)return {period,key:'reference',palette:null,title:'Reference map',source:'Reference cartography'};
 const key=state.active.key,dataset=DATASETS[key];
 return {period,key,palette:dataset.palette,title:dataset.title,source:'NASA GIBS / '+dataset.name};
}
function updateBurnBackdrop(product){
 const map=maps[product.period];
 const container=map.getContainer();
 const light=product.key==='nbr'||product.key==='dnbr';
 if(container.classList.contains('burn-context')===light)return;
 container.classList.toggle('burn-context',light);
 map.referenceLandLayer?.setStyle(feature=>referenceStyle(feature,light));
 state.selections.find(selection=>selection.map===map)?.layer.setStyle(studyOutline(light));
}
function updateImageryLegend(){
 const periods=state.mode==='single'?['a']:['a','b'];
 const products=periods.map(displayedProduct);
 const first=products[0];
 const map=$('map-workspace');
 map.dataset.layerA=first.key;
 map.dataset.layerB=products[1]?.key||'';
 products.forEach(updateBurnBackdrop);
 for(const button of document.querySelectorAll('[data-layer]')){
  const key=button.dataset.layer;
  button.setAttribute('aria-pressed',String(products.some(product=>product.key===key||(product.key==='dnbr'&&key==='nbr'))&&
   !(key==='sar'&&DATASETS[state.eventPair?.layer]?.radarDifference)));
 }
 const mixed=products.some(product=>product.source!==first.source||product.key!==first.key);
 const change=products.some(product=>product.key==='dnbr');
 const radarChange=products.find(product=>DATASETS[product.key]?.radarDifference);
 $('legend-title').textContent=change?'BURN CHANGE · dNBR':radarChange?radarChange.title.toUpperCase():mixed?'MIXED DATASETS':first.title.toUpperCase();
 $('source-label').textContent=products.every(product=>product.source===first.source)?first.source:
  products.map(product=>product.period.toUpperCase()+': '+product.source).join(' · ');
 const colours=$('legend-colours');
 colours.replaceChildren();
 const sharedPalette=products.every(product=>product.palette===first.palette);
 const palettes=sharedPalette?[first]:(change||radarChange)?[...products].reverse():products;
 for(const product of palettes){
  if(!sharedPalette){
   const heading=document.createElement('p');
   heading.className='legend-period';
   heading.textContent=product.period.toUpperCase()+' · '+product.title;
   colours.appendChild(heading);
  }
  if(product.palette)colours.appendChild($('legend-'+product.palette).content.cloneNode(true));
 }
 const note=$('legend-text');
 if(change){
  note.textContent='A shows NBR. B shows A minus the later NBR where both dates have usable pixels. Pale gaps show the reference map.';
 }else if(radarChange){
  note.textContent='Comparison minus baseline in decibels over the valid overlap. The display scale is clipped at ±7 dB.';
 }else if(mixed){
  note.textContent=sharedPalette?'Both products use true colour. Sentinel-2 is limited to its scene footprint.':'Read each period using its product palette.';
 }else if(!first.palette){
  note.textContent='Undated reference cartography';
 }else if(first.note){
  note.textContent=first.note+(first.key==='sar'&&state.eventPair?.same_orbit===false?
   ' The dates use different viewing geometry.':'');
 }else if(first.palette==='hotspots'){
  note.textContent='The dark basemap supplies geographic context. An empty area can also reflect observation gaps.';
 }else if(first.palette==='ndsi'){
  note.textContent='Snow-cover index on NASA’s 0–100 scale. Cloud and night classes show limited visibility.';
 }else if(first.key==='sentinel'){
  note.textContent='10 m RGB inside the scene footprint.';
 }else if(first.palette==='ndvi'){
  note.textContent='Monthly greenness · transparent areas have no displayed value.';
 }else{
  note.textContent='Colours vary with surface and atmosphere.';
 }
}
function showCloud(period,value,kind){
 const label=$('map-cloud-'+period);
 const present=value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value));
 label.hidden=!present;
 const qualifier=kind==='confidence'?'low confidence':'cloud';
 label.textContent=present?`${Number(value).toLocaleString('en-CA',{maximumFractionDigits:1})}% ${qualifier}`:'';
 label.title=kind==='confidence'?'Share of the area below high clear-sky confidence':
  kind==='scene'?'Estimated cloud cover across the full satellite scene':
  kind==='local'?'Estimated cloud or cloud shadow over sampled pixels':'Estimated daytime cloud cover over the sampled area';
}
function updateActiveLabels(){
 updateImageryLegend();
 updateEventControls();
 const cloud=state.active?.cloud;
 for(const period of ['a','b']){
  showCloud(period,cloud?.[period],cloud?.kind);
  if(!state.active)continue;
  const dateNode=$('map-date-'+period);
  dateNode.textContent=dateLabel(state.active[period],state.active.key).toUpperCase();
  dateNode.removeAttribute('title');
 }
 if(!state.active)return;
 const {key}=state.active;
 $('observation-note').textContent=key==='ndvi'?'Monthly composites · not a live feed':'Dated observations · not a live feed';
}
function updateDisplayedLabels(){
 updateActiveLabels();const count=['a','b'].filter(p=>state.highres[p]).length;if(!count)return;
 for(const p of ['a','b']){
  const displayed=state.highres[p];
  if(!displayed)continue;
  const dateNode=$('map-date-'+p);
  const info=displayed.observation;
  const key=displayed.product.key;
  const radarChange=DATASETS[key]?.radarDifference;
  const title=key==='dnbr'?'dNBR':radarChange?`${info.polarization} change`:info.sensor||info.collection;
  dateNode.textContent=(radarChange&&state.mode==='single'?info.baseline_date+' → ':'')+info.date+' · '+title;
  dateNode.title=displayed.product.key==='dnbr'?'Period A NBR minus Period B NBR':
   [info.id,info.local_cloud_percent!=null?`${info.local_cloud_percent}% estimated local cloud or shadow`:null].filter(Boolean).join(' · ');
  showCloud(p,info.local_cloud_percent,'local');
 }
 $('observation-note').textContent=count===2||state.mode==='single'?'Selected acquisitions · gaps are unknown':'Mixed products · check source labels';
}
function clearHighres(){
 for(const p of ['a','b']){
  if(state.highres[p]){maps[p].removeLayer(state.highres[p].layer);state.highres[p]=null;}
  state.layers[p]?.setOpacity(1);
 }
 state.eventPair=null;
}
function cancelArchiveCheck(){
 clearTimeout(comparisonTimer);
 state.applySequence++;
 archiveRequest?.abort();
 archiveRequest=null;
 state.eventRequestMode=null;
}
function showImageryAction(label){
 const button=$('apply');
 button.hidden=!label;
 if(label)$('imagery-action-label').textContent=label;
}
function choiceLabel(key){
 const option=Array.from($('dataset').options).find(option=>option.value===key);
 return option?.textContent.split(' – ')[0]||'imagery';
}
function imageryChoice(){
 return {key:$('dataset').value,dates:currentDateTargets(),targets:dateTargets,
  auto:automaticDates,polarization:$('sar-polarization')?.value||''};
}
function restoreImageryChoice(choice){
 $('dataset').value=choice.key;
 $('date-a').value=choice.dates.a;
 $('date-b').value=choice.dates.b;
 $('sar-polarization').value=choice.polarization;
 automaticDates=choice.auto;
 dateTargets=choice.targets;
 updateDataset();
 updateEventControls();
}
function imageryFailed(message){
 retryChoice=imageryChoice();
 const shownChoice=state.eventPair?.choice||state.active?.choice;
 if(shownChoice){
  restoreImageryChoice(shownChoice);
  message+=` Showing ${choiceLabel(shownChoice.key)}.`;
 }
 status(message,true);
 showImageryAction(`Retry ${choiceLabel(retryChoice.key)}`);
}
function queueComparison(delay=220){
 // Reject an old check as soon as a control changes, before the debounce or validation.
 cancelArchiveCheck();
 retryChoice=null;
 showImageryAction('');
 updateEventControls();
 status(`Loading ${choiceLabel($('dataset').value)}…`);
 if(delay)comparisonTimer=setTimeout(applyComparison,delay);
 else applyComparison();
}

function currentDateTargets(){
 return {a:$('date-a').value,b:$('date-b').value};
}

function applyManualDates(){
 automaticDates=false;
 dateTargets=currentDateTargets();
 queueComparison();
}

function activeEvent(){
 const event=$('comparison-settings')?.dataset;
 return event?.eventDate&&state.roi?.contains([Number(event.lat),Number(event.lon)])?event:null;
}

function moveMonth(iso,offset){
 const month=new Date(iso.slice(0,7)+'-01T12:00:00Z');
 month.setUTCMonth(month.getUTCMonth()+offset);
 return month.toISOString().slice(0,10);
}

function localLayerDates(key,dates,event){
 let {a,b}=dates;
 if(key==='ndvi'&&a&&b){
  a=normalizeDate(a,key);b=normalizeDate(b,key);
  const swapped=dates.a>dates.b;
  let [before,after]=swapped?[b,a]:[a,b];
  if(event){
   const previous=moveMonth(event.eventDate,-1),next=moveMonth(event.eventDate,1);
   if(before>previous)before=previous;
   if(after<next)after=next;
  }else if(before===after){
   if(moveMonth(after,1)<=today())after=moveMonth(after,1);
   else before=moveMonth(before,-1);
  }
  [a,b]=swapped?[after,before]:[before,after];
 }
 return {a,b,note:['terra','aqua','falsecolor','viirs','ndsi'].includes(key)?'Local cloud coverage could not be checked.':''};
}

function cloudScreeningBounds(){
 const bounds=state.roi||maps.a.getBounds();
 const limits=state.roi?[[-85,-180],[85,180]]:CANADA_BOUNDS;
 const west=Math.max(limits[0][1],bounds.getWest()), east=Math.min(limits[1][1],bounds.getEast());
 const south=Math.max(limits[0][0],bounds.getSouth()), north=Math.min(limits[1][0],bounds.getNorth());
 if(east<=west||north<=south)return null;
 return [west,south,east,north];
}

async function autoNationalDates(key,dates,signal){
 const event=activeEvent();
 const fallback=localLayerDates(key,dates,event);
 if(!document.querySelector('meta[name="explorer-runtime"][content="python"]'))return fallback;
 const params=new URLSearchParams({layer:key,...dates});
 const bounds=cloudScreeningBounds();
 if(bounds)params.set('bbox',bounds.map(n=>n.toFixed(5)).join(','));
 if(event){
  params.set('event',event.eventDate);
  if(event.category)params.set('category',event.category);
 }
 const cacheKey=params.toString();
 const previous=cached(recommendedDates,cacheKey);
 if(previous)return previous;
 const timeout=AbortSignal.timeout(20000);
 let result,response;
 try{
  response=await fetch('api/imagery-dates?'+params,{
   signal:AbortSignal.any?AbortSignal.any([signal,timeout]):signal,
   cache:'no-store',headers:{Accept:'application/json'}
  });
  result=await response.json();
 }catch(error){
  if(signal.aborted)throw error;
  return fallback;
 }
 if(!response.ok){
  if(response.status===400&&result.error)throw new Error(result.error);
  return fallback;
 }
 if(result.verified&&(!result.cloud||(result.cloud.a!=null&&result.cloud.b!=null)))
  remember(recommendedDates,cacheKey,result);
 return result;
}

async function applyComparison(){
 cancelArchiveCheck();
 retryChoice=null;
 showImageryAction('');
 $('apply').disabled=false;
 const key=$('dataset').value,d=DATASETS[key];
 const useAuto=automaticDates;
 const targets=useAuto?dateTargets:currentDateTargets();
 let {a,b}=targets;
 const singleScene=d.scene&&!d.radarDifference&&state.mode==='single';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(a)||(!singleScene&&!/^\d{4}-\d{2}-\d{2}$/.test(b))){
  status(singleScene?'Choose a valid date for period A.':'Choose a valid date for both periods.',true);return;
 }
 if(d.scene){
  const event=activeEvent();
  if(key==='sar-vv-repeat'&&!event){imageryFailed('Open a dated event to view a pre-event VV repeat.');return;}
  if(key==='sar-vv-repeat'&&!useAuto&&!(a<b&&b<event.eventDate)){
   status('Choose two dates in order before the event for the VV repeat.',true);return;
  }
  if(useAuto&&event&&!singleScene&&!d.radarDifference){
   const reversed=a>b;
   let [before,after]=reversed?[b,a]:[a,b];
   if(before>=event.eventDate)before=addDays(event.eventDate,-1);
   if(after<event.eventDate)after=event.eventDate;
   if(before<d.min&&event.eventDate>d.min)before=d.min;
   [a,b]=reversed?[after,before]:[before,after];
  }
  const automaticRadar=d.radarDifference&&useAuto&&event&&event.eventDate>d.min;
  if(!automaticRadar&&(a<d.min||(!singleScene&&b<d.min))||a>today()||(!singleScene&&b>today())){
   imageryFailed(`${choiceLabel(key)} is available from ${dateFormat(d.min)}.`);return;
  }
  if(!singleScene&&a===b){status('Choose two different dates to compare.',true);return;}
  return applyEventComparison(key,a,b,useAuto);
 }
 const sequence=state.applySequence;
 archiveRequest=new AbortController();
 $('apply').disabled=true;status(useAuto?'Checking nearby imagery dates…':'Checking both dates in NASA’s archive…');
 try{
  const signal=archiveRequest.signal;
  const event=activeEvent();
  const planned=event?.dataset===key&&event.before===normalizeDate(a,key)&&event.after===normalizeDate(b,key);
  const chosen=useAuto?await autoNationalDates(key,targets,signal):{
   a:normalizeDate(a,key),b:normalizeDate(b,key),verified:planned&&event.datesVerified==='1',
   cloud:planned&&event.cloudKind?{a:event.cloudA,b:event.cloudB,kind:event.cloudKind}:null,
   timing_note:planned?event.timingNote:''
  };
  if(sequence!==state.applySequence)return;
  ({a,b}=chosen);
  if(a<d.min||b<d.min||a>today()||b>today())throw new Error(`This layer is available from ${dateFormat(d.min)}.`);
  if(a===b)throw new Error(key==='ndvi'?'Choose two different calendar months.':'Choose two different dates to compare.');
  const available=chosen.verified?[true,true]:await Promise.all([dateAvailable(d,a,signal),dateAvailable(d,b,signal)]);
  if(sequence!==state.applySequence)return;
  if(available.some(v=>!v)){const missing=available.map((v,i)=>v?null:dateLabel(i?b:a,key)).filter(Boolean).join(' and ');throw new Error(`No published imagery for ${missing}.`);}
  $('date-a').value=a;$('date-b').value=b;
  clearHighres();
  for(const p of ['a','b']){
   if(state.layers[p])maps[p].removeLayer(state.layers[p]);
   const layer=createNationalLayer(d,p==='a'?a:b);
   let failures=0;
   layer.on('tileerror',()=>{
    if(++failures<=1||sequence!==state.applySequence)return;
    status('Some imagery tiles are unavailable. Gaps do not indicate no change.',true);
    showImageryAction('Retry imagery');
   });
   layer.addTo(maps[p]);state.layers[p]=layer;
  }
  state.active={key,a,b,cloud:chosen.cloud,choice:imageryChoice(),verifiedAt:new Date().toISOString(),
   availability:chosen.note||'Dates published globally; local clear coverage not verified'};
  updateActiveLabels();
  status(chosen.timing_note||'');
  if(key==='ndvi')toast('NDVI uses whole calendar months. Map labels show the actual composite months.');
 }catch(error){
  if(sequence!==state.applySequence)return;
  imageryFailed(error.message||`${choiceLabel(key)} couldn’t load.`);
 }finally{
  if(sequence===state.applySequence){archiveRequest=null;$('apply').disabled=false;}
 }
}
function eventBounds(bounds){
 if(!bounds)return null;
 const [west,south,east,north]=[bounds.getWest(),bounds.getSouth(),bounds.getEast(),bounds.getNorth()];
 const width=111.32*(east-west)*Math.cos((north+south)*Math.PI/360);
 const height=111.32*(north-south);
 return width>0&&height>0&&width<=75&&height<=75 ? [west,south,east,north] : null;
}

function updateEventControls(){
 const help=$('event-layer-help');
 if(!help)return;
 const key=$('dataset').value;
 const hasBounds=Boolean(eventBounds(state.roi));
 const pair=state.eventPair?.layer===key?state.eventPair:null;
 help.hidden=!DATASETS[key]?.scene||hasBounds;
 const sar=$('sar-polarization-control');
 if(sar)sar.hidden=key!=='sar';
 const delta=$('dnbr-preview');
 if(delta){
  const showingDelta=state.highres.b?.product?.key==='dnbr';
  delta.hidden=key!=='nbr'||state.mode==='single'||!pair?.periods.delta;
  delta.setAttribute('aria-pressed',String(showingDelta));
  delta.textContent=showingDelta?'Show Period B NBR':'Show dNBR in Period B';
 }
 if(help.hidden)return;
 help.textContent=state.roi
  ? 'Use Select area to draw a box up to 75 km wide and high.'
  : 'Search for a place or use Select area to load regional imagery.';
}

function sceneRecord(observation,layer,key){
 const titles={sentinel:'Sentinel-2 true colour',nbr:'Normalized Burn Ratio',dnbr:'Change in NBR (dNBR)',ndwi:'Normalized Difference Water Index',sar:'Sentinel-1 backscatter'};
 const notes={
  sentinel:'Clouds can obscure the ground. No data outside the acquisition footprint.',
  nbr:'Lower values can indicate burned or exposed ground. Pale gaps show the reference map where pixels were masked or outside coverage.',
  dnbr:'Period A minus Period B where both observations have valid pixels.',
  ndwi:'Higher values can indicate open water.',
  sar:'Low backscatter can indicate smooth water or radar shadow.'
 };
 const source=(observation.sensor||observation.collection)+(observation.polarization?' '+observation.polarization.toUpperCase():'');
 return {layer,observation,product:{key,title:titles[key]||DATASETS[key].title,source,note:notes[key]}};
}

async function requestEventScenes(params,signal){
 const deadline=Date.now()+150000;
 let pause=650;
 let retries=0;
 do{
  const timeout=AbortSignal.timeout(Math.max(1,Math.min(8000,deadline-Date.now())));
  let response;
  try{
   response=await fetch('api/scenes?'+params,{
    signal:AbortSignal.any?AbortSignal.any([signal,timeout]):signal,
    cache:'no-store',headers:{Accept:'application/json'}
   });
  }catch(error){
   if(signal.aborted||retries>=3||!['TimeoutError','TypeError'].includes(error.name))throw error;
  }
  const temporary=!response||([429,502,503,504].includes(response.status)&&retries<3);
  if(temporary)retries++;
  else if(response.status===202)retries=0;
  else{
   const json=await response.json().catch(()=>null);
   if(!json)throw new Error('Regional processing could not reach the Python Explorer.');
   if(!response.ok){
    const detail=typeof json.error==='string'?json.error:typeof json.message==='string'?json.message:'Scene processing failed. Try another date or a smaller area.';
    throw new Error(detail);
   }
   return json;
  }
  await new Promise((resolve,reject)=>{
   const stop=()=>{
    clearTimeout(timer);
    reject(signal.reason||new Error('Scene request cancelled.'));
   };
   const retryAfter=Number(response?.headers.get('Retry-After'));
   const delay=temporary?Math.max(pause,Math.min(retryAfter*1000,4000)||1600):pause;
   const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve();},delay);
   if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});
  });
  pause=Math.min(pause+300,1700);
 }while(Date.now()<deadline);
 throw new Error('The scene is still processing. Use Retry scene to check again.');
}

async function applyEventComparison(key,a,b,useAuto){
 const bounds=eventBounds(state.roi);
 if(!bounds){
  $('controls').classList.add('open');
  updateEventControls();
  status(`Choose a study area to load ${choiceLabel(key)}.`);
  return;
 }
 const sequence=state.applySequence;
 const mode=state.mode;
 const controller=new AbortController();
 archiveRequest=controller;
 state.eventRequestMode=mode;
 const params=new URLSearchParams({layer:key,a,b,bbox:bounds.map(n=>n.toFixed(5)).join(','),
  mode:mode==='single'?'single':'split'});
 const event=activeEvent();
 if(event)params.set('event',event.eventDate);
 if(useAuto)params.set('auto','1');
 const polarization=$('sar-polarization')?.value;
 if(key==='sar'&&polarization)params.set('polarization',polarization);
 $('apply').disabled=true;
 status(useAuto&&key!=='sar'&&!DATASETS[key].radarDifference?
  `Finding clear images for ${choiceLabel(key)}…`:`Loading ${choiceLabel(key)}…`);
 const staged=[];
 const cacheKey=params.toString();
 try{
  const periods=mode==='single'?['a']:['a','b'];
  const prepare=manifest=>Promise.all(periods.map(async period=>{
   const observation=manifest.periods?.[period];
   if(!observation)throw new Error('No usable scene was returned for period '+period.toUpperCase()+'.');
   const layer=await window.HighResComparison.prepareEvent(observation,{signal:controller.signal,bounds:manifest.bounds});
   return {period,item:sceneRecord(observation,layer,observation.product||key)};
  }));
  let manifest=cached(sceneManifests,cacheKey),entries;
  if(!manifest&&mode==='single'){
   const pairedParams=new URLSearchParams(params);
   pairedParams.set('mode','split');
   const paired=cached(sceneManifests,pairedParams.toString());
   const image=paired?.periods[DATASETS[key].radarDifference?'b':'a'];
   if(image)manifest={...paired,periods:{a:image}};
  }
  if(manifest){
   try{entries=await prepare(manifest);}
   catch(error){
    if(controller.signal.aborted)throw error;
    sceneManifests.delete(cacheKey);
   }
  }
  if(!entries){
   manifest=await requestEventScenes(params,controller.signal);
   if(sequence!==state.applySequence)return;
   entries=await prepare(manifest);
   remember(sceneManifests,cacheKey,manifest,12);
  }
  if(sequence!==state.applySequence)return;
  for(const {period,item} of entries){
   item.layer.addTo(maps[period]);
   staged.push({period,layer:item.layer});
  }
  clearHighres();
  for(const {period,item} of entries){
   state.highres[period]=item;
   state.layers[period]?.setOpacity(0);
  }
  state.eventPair={...manifest,requested:{a,b},name:state.roiName};
  if(useAuto||DATASETS[key].radarDifference){
   const difference=entries.find(({item})=>DATASETS[item.product.key]?.radarDifference)?.item.observation;
   if(difference){
    $('date-a').value=difference.baseline_date;
    $('date-b').value=difference.comparison_date;
   }else for(const {period,item} of entries)$('date-'+period).value=item.observation.date;
  }
  state.eventPair.choice=imageryChoice();
  updateDisplayedLabels();
  if(manifest.periods.delta?.preview_url){
   const warmChange=()=>{
    if(sequence===state.applySequence)window.HighResComparison.prepareEvent(manifest.periods.delta,
     {bounds:manifest.bounds,signal:controller.signal}).catch(()=>{});
   };
   if(window.requestIdleCallback)window.requestIdleCallback(warmChange,{timeout:1500});
   else setTimeout(warmChange,100);
  }
  const latest=entries.map(({item})=>item.observation.date).sort().at(-1);
  const daysAfter=event?(Date.parse(latest)-Date.parse(event.eventDate))/86400000:0;
  const timing=key==='ndwi'&&event?.category==='flood'&&daysAfter>5
   ? `The later image was acquired ${daysAfter} days after the flood.`:'';
  status(timing);
 }catch(error){
  controller.abort();
  for(const {period,layer} of staged)maps[period].removeLayer(layer);
  if(sequence!==state.applySequence)return;
  const reason=error.name==='TimeoutError'?'The image service took too long.':
   /busy/.test(error.message)?'The image service is busy.':
   /No (?:usable|overlapping)/.test(error.message)?`No usable images found for ${choiceLabel(key)} on these dates.`:
   `${choiceLabel(key)} couldn’t load.`;
  imageryFailed(reason);
 }finally{
  if(sequence===state.applySequence){
   archiveRequest=null;
   state.eventRequestMode=null;
   $('apply').disabled=false;
  }
 }
}

async function toggleDelta(){
 const pair=state.eventPair;
 const button=$('dnbr-preview');
 const active=state.highres.b;
 if(!pair?.periods.delta||!active||state.mode==='single')return;
 const useDelta=active.product.key!=='dnbr';
 const observation=pair.periods[useDelta?'delta':'b'];
 button.disabled=true;
 try{
  const layer=await window.HighResComparison.prepareEvent(observation,{bounds:pair.bounds});
  if(state.eventPair!==pair||state.highres.b!==active||$('dataset').value!=='nbr')return;
  layer.addTo(maps.b);
  maps.b.removeLayer(active.layer);
  state.highres.b=sceneRecord(observation,layer,useDelta?'dnbr':'nbr');
  updateDisplayedLabels();
  status(useDelta?'Period B shows dNBR: before NBR minus after NBR.':'Period B shows the after-scene NBR.');
 }catch{
  if(state.eventPair===pair)status('The change layer could not load.',true);
 }finally{button.disabled=false;}
}

function selectArea(bounds,name,fit=true){
 state.roi=bounds;state.roiName=name;state.selections.forEach(({map,layer})=>map.removeLayer(layer));state.selections=[];
 for(const p of ['a','b']){
  const map=maps[p];
  const layer=L.rectangle(bounds,{pane:'overlayPane',weight:1.5,dashArray:'5 5',fillOpacity:.035,interactive:false,
   ...studyOutline(map.getContainer().classList.contains('burn-context'))}).addTo(map);
  state.selections.push({map,layer});
 }
 $('area-label').textContent=name;$('area-hint').textContent=`Selected bounds: ${bounds.getSouth().toFixed(2)}° to ${bounds.getNorth().toFixed(2)}° N · ${bounds.getWest().toFixed(2)}° to ${bounds.getEast().toFixed(2)}° E`;
 if(fit)maps.a.fitBounds(bounds,{padding:[60,70],maxZoom:11});
 if(DATASETS[$('dataset').value]?.scene||automaticDates)queueComparison();
}
function clearArea(){
 cancelDrawing();
 state.roi=null;state.roiName='All of Canada';
 state.selections.forEach(({map,layer})=>map.removeLayer(layer));state.selections=[];
 $('area-label').textContent='All of Canada';
 $('area-hint').textContent='Search a place, enter coordinates, or select an area.';
 if(DATASETS[$('dataset').value]?.scene){
  if(state.eventPair){
   clearHighres();
   for(const p of ['a','b'])$('map-date-'+p).textContent='Unavailable';
   updateDisplayedLabels();
  }
  queueComparison();
 }
}
function selectPlace(place){
 const lat=Number(place.lat),lon=Number(place.lon);
 const latDelta=.17,lonDelta=.22/Math.max(.15,Math.cos(lat*Math.PI/180));
 selectArea(L.latLngBounds([lat-latDelta,lon-lonDelta],[lat+latDelta,lon+lonDelta]),place.name||place.label);
 $('search-input').value=place.name||place.label;$('search-results').replaceChildren();
 if(!DATASETS[$('dataset').value]?.scene)$('controls').classList.remove('open');
}
const normalized = s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
let searchSequence=0;
function renderSearchResults(places){const node=$('search-results');node.replaceChildren();places.slice(0,7).forEach(place=>{const button=document.createElement('button');button.type='button';button.textContent=place.name||place.label;const detail=document.createElement('small');detail.textContent=place.province||place.label||'Canada';button.append(detail);button.addEventListener('click',()=>selectPlace(place));node.append(button);});}
async function searchPlaces(query){
 const sequence=++searchSequence;query=query.trim();if(query.length<2){$('search-results').textContent='Enter a place name or latitude, longitude.';return;}
 const coord=query.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
 if(coord){const lat=Number(coord[1]),lon=Number(coord[2]);if(lat<41.6||lat>83.2||lon< -141.1||lon> -52.5){$('search-results').textContent='Use coordinates within Canada’s geographic extent (latitude, longitude).';return;}selectPlace({lat,lon,name:lat.toFixed(3)+'°, '+lon.toFixed(3)+'°'});toast('Coordinates selected. The Canada outline is generalized; check that your area lies in Canada.');return;}
 const q=normalized(query),local=state.places.filter(p=>normalized([p.name,p.label,...(p.aliases||[])].join(' ')).includes(q));
 if(local.length){renderSearchResults(local);return;}
 $('search-results').textContent='Searching Canadian places…';
 try{
  const params=new URLSearchParams({f:'json',SingleLine:query,sourceCountry:'CAN',outFields:'City,Region,Country',maxLocations:'6'});
  const data=await(await fetchTimed('https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?'+params,12000)).json();
  if(sequence!==searchSequence)return;
  const results=(data.candidates||[]).filter(c=>c.attributes?.Country==='CAN'||c.attributes?.Country==='Canada').map(c=>({name:c.address,label:c.address,province:c.attributes.Region,lat:c.location.y,lon:c.location.x}));
  if(!results.length){$('search-results').textContent='No Canadian match found. Try a nearby town or latitude, longitude.';return;}renderSearchResults(results);
 }catch{$('search-results').textContent='Online search is unavailable. Try one of the built-in cities, or enter latitude, longitude.';}
}
function cancelDrawing(){state.drawing=false;state.drawStart=null;$('map-workspace').classList.remove('draw-mode');$('draw-area').textContent='Select area';state.drawPreview?.forEach(({map,layer})=>map.removeLayer(layer));state.drawPreview=null;}
function previewArea(end){state.drawPreview?.forEach(({map,layer})=>map.removeLayer(layer));state.drawPreview=[];for(const p of ['a','b']){const layer=L.rectangle(L.latLngBounds(state.drawStart,end),{color:'#d8efaa',weight:1,dashArray:'4 4',fillOpacity:.1,interactive:false}).addTo(maps[p]);state.drawPreview.push({map:maps[p],layer});}}
function finishArea(end){const bounds=L.latLngBounds(state.drawStart,end);cancelDrawing();if(bounds.getNorth()-bounds.getSouth()<.001||bounds.getEast()-bounds.getWest()<.001){toast('Select two corners farther apart.');return;}if(bounds.getNorth()<41.6||bounds.getSouth()>83.2||bounds.getEast()< -141.1||bounds.getWest()> -52.5){toast('Choose an area within Canada.');return;}selectArea(bounds,'Custom study area',false);toast('Study area selected.');}
function drawArea(){if(state.drawing){cancelDrawing();return;}state.drawing=true;state.drawStart=null;$('map-workspace').classList.add('draw-mode');$('draw-area').textContent='Cancel selection';$('area-hint').textContent='Click two opposite corners on the map. Escape cancels.';$('controls').classList.remove('open');toast('Click the first corner, then the opposite corner of your study area.');}
function exportRecord(){
 const {active,eventPair,highres,roi}=state;
 if(!active&&!highres.a&&!highres.b){toast('Load a comparison before exporting a record.');return;}
 const overview={};
 if(active){
  const config=DATASETS[active.key];
  for(const p of ['a','b']){
   overview[p]={source:'NASA GIBS / '+config.name,date:active[p],label:dateLabel(active[p],active.key)};
   if(!config.wms)overview[p].tileUrl=tileUrl(config,active[p]);
  }
 }
 const selected={};
 const periods={};
 const panels=state.mode==='single'?['a']:['a','b'];
 for(const p of panels){
  const info=highres[p];
  if(!info){
   if(overview[p])periods[p]=overview[p];
   continue;
  }
  const item=info.observation;
  selected[p]={id:item.id,acquired:item.date,metadata:item.source};
  periods[p]={...selected[p],source:info.product.source,product:info.product.key,gsd:item.gsd,display_m:item.display_m,
   polarization:item.polarization,orbit:item.orbit,local_cloud_percent:item.local_cloud_percent,
   observed_percent:item.observed_percent,baseline_date:item.baseline_date,baseline_source:item.baseline_source,
   comparison_date:item.comparison_date,overlap_percent:item.overlap_percent,coverage:'Processed study area; no-data outside'};
 }
 const key=eventPair?.layer||active?.key||'sentinel';
 const bbox=eventPair?.bounds||(roi?[roi.getWest(),roi.getSouth(),roi.getEast(),roi.getNorth()]:[-141.01,41.67,-52.64,83.12]);
 const record={
  title:'Canadian Disasters Monitor · comparison record',
  exportedAt:new Date().toISOString(),
  area:{name:eventPair?.name||state.roiName,bbox,note:'Study bounding box'},
  dataset:{...DATASETS[key],key},
  periods,
  requestedDates:eventPair?.requested||null,
  availability:eventPair?'Scene acquisitions selected near requested dates':active?.availability,
  verifiedAt:active?.verifiedAt,
  view:{mode:state.mode,swipePercent:Number($('swipe').value),center:maps.a.getCenter(),zoom:maps.a.getZoom()},
  imagery:Object.fromEntries(Object.entries(overview).filter(([,value])=>value.tileUrl).map(([p,value])=>[p,value.tileUrl])),
  nationalOverviewPeriods:overview,
  highResolutionSelections:selected,
  limitations:['Clouds, shadows, snow, darkness and no-data can obscure land.',
   'Map labels and reference cartography are undated.',
   'Spectral indices and radar backscatter support interpretation. Confirm impacts with independent evidence.'],
  sources:['https://nasa-gibs.github.io/gibs-api-docs/','https://earth-search.aws.element84.com/v1','data/sources.json']
 };
 const dates=Object.values(periods).map(period=>(period.date||period.acquired||'').slice(0,10)).join('_');
 const blob=new Blob([JSON.stringify(record,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');
 link.href=url;link.download='canada-comparison-'+dates+'.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 toast('Comparison record exported with dates, sources, area and limitations.');
}
async function init(){
 if(!window.L){status('The map library could not load. Please refresh.',true);return;}
 maps.a=makeMap('a');maps.b=makeMap('b');L.control.scale({imperial:false,position:'bottomleft'}).addTo(maps.a);showCanada();updateDataset();
 $('swipe').addEventListener('input',updateSwipe);document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>updateMode(b.dataset.mode)));
 const dataset=$('dataset');
 dataset.addEventListener('change',()=>{
  automaticDates=true;
  updateDataset();
  queueComparison(0);
 });
 const layers=$('quick-layers');
 const layersToggle=layers.querySelector('summary');
 setupQuickLayers(dataset,layers);
 $('apply').addEventListener('click',()=>{
  if(retryChoice)restoreImageryChoice(retryChoice);
  applyComparison();
 });
 for(const period of ['a','b']){
  const field=$('date-'+period);
  field.addEventListener('input',applyManualDates);
  field.addEventListener('change',applyManualDates);
 }
 $('dnbr-preview')?.addEventListener('click',toggleDelta);
 $('sar-polarization')?.addEventListener('change',()=>queueComparison(0));
 $('search-form').addEventListener('submit',e=>{e.preventDefault();searchPlaces($('search-input').value);});
 document.querySelectorAll('[data-place]').forEach(b=>b.addEventListener('click',()=>{const p=state.places.find(p=>p.name===b.dataset.place);if(p)selectPlace(p);else searchPlaces(b.dataset.place);}));
 $('draw-area').addEventListener('click',drawArea);$('clear-area').addEventListener('click',()=>{clearArea();toast('Study area cleared.');});$('home').addEventListener('click',()=>{clearArea();showCanada();});$('zoom-in').addEventListener('click',()=>maps.a.zoomIn());$('zoom-out').addEventListener('click',()=>maps.a.zoomOut());
 $('swap').addEventListener('click',()=>{
  const a=$('date-a').value;$('date-a').value=$('date-b').value;$('date-b').value=a;
  applyManualDates();
 });
 $('export').addEventListener('click',exportRecord);
 $('about').addEventListener('click',()=>$('about-dialog').showModal());$('close-about').addEventListener('click',()=>$('about-dialog').close());
 const controls=$('controls');
 const openControls=$('mobile-open');
 const closeControls=$('mobile-close');
 new MutationObserver(()=>{
  openControls.setAttribute('aria-expanded',String(controls.classList.contains('open')));
 }).observe(controls,{attributes:true,attributeFilter:['class']});
 openControls.addEventListener('click',()=>{
  controls.classList.add('open');
  closeControls.focus();
 });
 closeControls.addEventListener('click',()=>{
  controls.classList.remove('open');
  openControls.focus();
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  if(layers.open){
   layers.open=false;
   layersToggle.focus();
   return;
  }
  cancelDrawing();
  controls.classList.remove('open');
 });
 new ResizeObserver(()=>{const c=maps.a.getCenter(),z=maps.a.getZoom();syncing=true;Object.values(maps).forEach(m=>{m.invalidateSize({pan:false});m.setView(c,z,{animate:false});});syncing=false;}).observe($('map-stage'));
 updateSwipe();
 const initialComparison=initializeImagery();
 const dataResults=await Promise.allSettled([fetch('data/places.json').then(r=>r.json()),fetch('data/canada.geojson').then(r=>r.json())]);
 if(dataResults[0].status==='fulfilled')state.places=Array.isArray(dataResults[0].value)?dataResults[0].value:dataResults[0].value.places||[];
 if(dataResults[1].status==='fulfilled'){state.boundary=dataResults[1].value;for(const m of Object.values(maps))L.geoJSON(state.boundary,{pane:'context',style:{color:'#bfcbdc',weight:1,opacity:.7,fill:false},interactive:false}).addTo(m);}
 await initialComparison;
}

async function initializeImagery(){
 dateTargets=currentDateTargets();
 const settings=$('comparison-settings')?.dataset;
 if(!settings)return applyComparison();
 if(settings.targetBefore&&settings.targetAfter){
  dateTargets={a:settings.targetBefore,b:settings.targetAfter};
 }

 const dataset=$('dataset');
 const fallback=settings.sceneA&&settings.sceneB&&!DATASETS[dataset.value].scene ? dataset.value:null;
 if(['swipe','split','single'].includes(settings.mode))updateMode(settings.mode);
 const lat=Number(settings.lat),lon=Number(settings.lon);
 if(settings.lat&&settings.lon&&Number.isFinite(lat)&&Number.isFinite(lon)){
  selectPlace({name:settings.place,lat,lon});
 }
 $('controls').classList.add('open');
 if(fallback){
  dataset.value='sentinel';
  updateDataset();
 }
 const key=dataset.value;
 automaticDates=!settings.lockedDates&&
  (DATASETS[key].scene||['ndvi','ndsi','hotspots'].includes(key));
 const applied=applyComparison();
 const sequence=state.applySequence;
 await applied;
 if(!fallback||state.applySequence!==sequence||state.highres.a)return;

 dataset.value=fallback;
 automaticDates=!settings.lockedDates;
 updateDataset();
 const overview=applyComparison();
 const overviewSequence=state.applySequence;
 status('Sentinel-2 is unavailable. Checking NASA imagery…');
 await overview;
 if(state.applySequence===overviewSequence&&state.active?.key===fallback&&!$('status').classList.contains('error')){
  if(!$('status').textContent)status('Showing NASA imagery.');
 }
}
document.addEventListener('DOMContentLoaded',init);
