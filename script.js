// script.js — Fetch location + OpenWeather API + Safety Suggestions (Hinglish)
// IMPORTANT: Replace API_KEY below with your OpenWeather API key
const API_KEY = '7079aa16a04f632c50fd6c90cb455c05'; // <- Replace with your OpenWeather API key

const getWeatherBtn = document.getElementById('getWeatherBtn');
const weatherCard = document.getElementById('weatherCard');
const errorEl = document.getElementById('error');
const iconEl = document.getElementById('icon');

const autoUpdateToggle = document.getElementById('autoUpdateToggle');
const updateIntervalSelect = document.getElementById('updateInterval');
const soundAlertCheckbox = document.getElementById('soundAlert');

const safetyCard = document.getElementById('safetyCard');
const safetyTitle = document.getElementById('safetyTitle');
const safetyMessage = document.getElementById('safetyMessage');
const safetyDetails = document.getElementById('safetyDetails');
const nextUpdateEl = document.getElementById('nextUpdate');

let lastWeatherSnapshot = null; // to detect changes
let intervalId = null;
let countdownTimer = null;

// nav toggle
document.getElementById('navToggle').addEventListener('click', ()=>{
  const nav = document.getElementById('navLinks');
  if(nav.style.display === 'flex') nav.style.display = 'none';
  else nav.style.display = 'flex';
});

// main button
getWeatherBtn.addEventListener('click', async () => {
  errorEl.classList.add('hidden');
  if(!navigator.geolocation){
    showError('Geolocation not supported in this browser.');
    return;
  }

  getWeatherBtn.disabled = true;
  getWeatherBtn.textContent = 'Fetching…';

  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;
    try {
      const data = await fetchWeather(lat, lon);
      handleNewWeather(data, lat, lon);
      // if auto-update is on, start or restart interval
      setupAutoUpdate(lat, lon);
    } catch (err) {
      showError(err.message || 'Failed to load weather.');
    } finally {
      getWeatherBtn.disabled = false;
      getWeatherBtn.textContent = 'Get My Location Weather';
    }
  }, (err) => {
    getWeatherBtn.disabled = false;
    getWeatherBtn.textContent = 'Get My Location Weather';
    showError('Location access denied or unavailable.');
  }, {enableHighAccuracy: false, timeout:10000});
});

// when user toggles auto-update or interval change
autoUpdateToggle.addEventListener('change', () => {
  if(!navigator.geolocation){
    autoUpdateToggle.checked = false;
    showError('Geolocation not supported.');
    return;
  }
  if(autoUpdateToggle.checked){
    // try to get position once to start
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = pos.coords.latitude, lon = pos.coords.longitude;
      setupAutoUpdate(lat, lon);
    }, () => {
      showError('Location access denied. Auto-update disabled.');
      autoUpdateToggle.checked = false;
    });
  } else {
    clearAutoUpdate();
  }
});

updateIntervalSelect.addEventListener('change', () => {
  // if auto-update is on, restart with new interval
  if(autoUpdateToggle.checked && lastWeatherSnapshot && lastWeatherSnapshot.coord){
    setupAutoUpdate(lastWeatherSnapshot.coord.lat, lastWeatherSnapshot.coord.lon);
  }
});

// -- core API fetch
async function fetchWeather(lat, lon){
  if(!API_KEY || API_KEY === 'YOUR_OPENWEATHER_API_KEY'){
    throw new Error('Please replace API_KEY in script.js with your OpenWeather API key.');
  }
  const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;
  const res = await fetch(url);
  if(!res.ok){
    // surface helpful message for common problems
    if(res.status === 401) throw new Error('Weather API error: Unauthorized (check your API key).');
    throw new Error('Weather API error: ' + res.statusText);
  }
  return res.json();
}

// when a new weather payload arrives
function handleNewWeather(data, lat, lon){
  renderWeather(data);
  const suggestion = generateSafetySuggestion(data);
  const changed = hasSignificantChange(lastWeatherSnapshot, data);
  lastWeatherSnapshot = data; // update snapshot
  renderSafetySuggestion(suggestion, changed);
}

// render main weather card
function renderWeather(data){
  document.getElementById('city').textContent = data.name || `${data.coord.lat.toFixed(2)}, ${data.coord.lon.toFixed(2)}`;
  const desc = data.weather && data.weather[0] ? data.weather[0].description : '—';
  document.getElementById('desc').textContent = desc.charAt(0).toUpperCase() + desc.slice(1);
  document.getElementById('temp').textContent = `${Math.round(data.main.temp)} °C`;
  document.getElementById('feels').textContent = `${Math.round(data.main.feels_like)} °C`;
  document.getElementById('humidity').textContent = `${data.main.humidity} %`;
  document.getElementById('wind').textContent = `${data.wind.speed} m/s`;

  const iconCode = data.weather && data.weather[0] ? data.weather[0].icon : null;
  if(iconCode){
    iconEl.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
    iconEl.alt = data.weather[0].main || 'Weather icon';
    iconEl.style.display = 'block';
  } else {
    iconEl.style.display = 'none';
  }

  weatherCard.classList.remove('hidden');
}

// generate safety suggestion (Hinglish)
function generateSafetySuggestion(data){
  // basic parameters
  const main = data.weather && data.weather[0] ? data.weather[0].main.toLowerCase() : '';
  const desc = data.weather && data.weather[0] ? data.weather[0].description.toLowerCase() : '';
  const temp = data.main.temp;
  const humidity = data.main.humidity;
  const wind = data.wind.speed;
  const clouds = data.clouds ? data.clouds.all : 0;

  // severity heuristic: low / medium / high
  let severity = 'low';
  // check high severity conditions
  if(main.includes('thunder') || desc.includes('thunderstorm') || desc.includes('tstorm') || main.includes('snow') && wind > 8){
    severity = 'high';
  } else if(main.includes('rain') && (wind > 10 || humidity > 85) ){
    severity = 'high';
  } else if(main.includes('snow') || desc.includes('blizzard') || visibilityLow(desc)){
    severity = 'medium';
  } else if(temp >= 40 || temp <= -5 || wind > 12){
    severity = 'medium';
  } else if(main.includes('rain') || main.includes('drizzle') || clouds > 60){
    severity = 'medium';
  }

  // build message in Hinglish
  let title = 'Safety Alert';
  let message = 'Koi khas dikkat nahi. Normal precautions follow karein.';
  let details = [];

  if(severity === 'high'){
    title = '⚠ High Alert';
    if(main.includes('thunder') || desc.includes('thunderstorm')){
      message = 'Thunderstorm expected — bahut savdhaan raho.';
      details.push('Khule field ya tall trees ke paas na raho.');
      details.push('Metal objects ya mobile charging na use karo.');
      details.push('Jaldi indoor aa jao aur safe jagah le lo.');
    } else if(main.includes('rain')){
      message = 'Heavy rain / storm ke chances — immediate caution.';
      details.push('Bade paani ke area se dur raho.');
      details.push('Power outages ke liye phone charged rakho.');
    } else if(main.includes('snow') || desc.includes('blizzard')){
      message = 'Heavy snow ya blizzard — travel postpone karein.';
      details.push('Drive mat karo agar possible nahi to bahut slow chalo.');
    } else {
      message = 'Severe weather expected — extra savdhani rakho.';
      details.push('Important cheezein secure kar lein.');
    }
  } else if(severity === 'medium'){
    title = '⚠ Medium Alert';
    if(main.includes('rain') || main.includes('drizzle')){
      message = 'Rain ho sakti hai — umbrella aur slippery se savdhan.';
      details.push('Paani se slippery ho sakta hai — careful chalna.');
      details.push('Electronics ko cover kar lo.');
    } else if(temp >= 40){
      message = 'Heat alert — dhup mein limited time spend karo.';
      details.push('Pani peete raho aur light kapde pehno.');
      details.push('Outdoor heavy kaam avoid karo.');
    } else if(main.includes('snow') || desc.includes('sleet')){
      message = 'Thand / halki barf — warm kapde aur careful driving.';
      details.push('Vehicle lights on rakho aur slow chalo.');
    } else if(wind > 8){
      message = 'Tez hawa chal rahi hai — udne wali cheezon se door raho.';
      details.push('Loose objects ko secure karo.');
    } else {
      message = 'Weather thoda unstable hai — normal caution mein raho.';
    }
  } else {
    title = '✅ Low Alert';
    message = 'Local weather thik lag raha hai. Routine precautions follow karein.';
    details.push('Agar bahar jaa rahe ho to normal safety follow karo.');
  }

  // add some context details
  details.push(`Weather: ${data.weather && data.weather[0] ? capitalize(data.weather[0].description) : '—'}`);
  details.push(`Temp: ${Math.round(temp)}°C • Humidity: ${humidity}% • Wind: ${wind} m/s`);

  return { severity, title, message, details };
}

function renderSafetySuggestion(suggestion, changed){
  // set class based on severity
  safetyCard.classList.remove('safety-low','safety-medium','safety-high');
  if(suggestion.severity === 'high') safetyCard.classList.add('safety-high');
  else if(suggestion.severity === 'medium') safetyCard.classList.add('safety-medium');
  else safetyCard.classList.add('safety-low');

  // set text
  safetyTitle.textContent = suggestion.title;
  safetyMessage.textContent = suggestion.message;
  safetyDetails.innerHTML = suggestion.details.map(d => `<div>• ${escapeHtml(d)}</div>`).join('');

  // show changed indicator
  if(changed){
    const small = document.createElement('div');
    small.style.fontSize = '0.85rem';
    small.style.marginTop = '8px';
    small.style.opacity = '0.95';
    small.textContent = 'New update — weather changed since last check.';
    safetyDetails.appendChild(small);

    // play sound if user allowed and severity high
    if(soundAlertCheckbox.checked){
      if(suggestion.severity === 'high'){
        playBeep(880, 0.18); // strong beep
      } else {
        playBeep(660, 0.12); // softer beep
      }
    }
  }

  safetyCard.classList.remove('hidden');

  // update next-update display (start countdown)
  if(autoUpdateToggle.checked){
    startCountdown(parseInt(updateIntervalSelect.value, 10));
  } else {
    nextUpdateEl.textContent = 'Next update in: —';
  }
}

// simple heuristic function to detect significant change between two weather payloads
function hasSignificantChange(oldData, newData){
  if(!oldData) return true; // first time
  try {
    const oldMain = oldData.weather && oldData.weather[0] ? oldData.weather[0].main.toLowerCase() : '';
    const newMain = newData.weather && newData.weather[0] ? newData.weather[0].main.toLowerCase() : '';
    if(oldMain !== newMain) return true;
    // large temp swing
    if(Math.abs(oldData.main.temp - newData.main.temp) >= 3) return true;
    // big wind change
    if(Math.abs((oldData.wind && oldData.wind.speed||0) - (newData.wind && newData.wind.speed||0)) >= 4) return true;
    // humidity jump
    if(Math.abs(oldData.main.humidity - newData.main.humidity) >= 15) return true;
    return false;
  } catch(e){
    return true;
  }
}

// manage auto-update
function setupAutoUpdate(lat, lon){
  clearAutoUpdate();
  if(!autoUpdateToggle.checked) return;
  const interval = parseInt(updateIntervalSelect.value, 10) || 3600000;
  intervalId = setInterval(async () => {
    try {
      const data = await fetchWeather(lat, lon);
      handleNewWeather(data, lat, lon);
    } catch (err){
      showError('Auto-update failed: ' + (err.message || 'Unknown error'));
    }
  }, interval);

  // immediately set countdown for the first interval
  startCountdown(interval);
}

function clearAutoUpdate(){
  if(intervalId) { clearInterval(intervalId); intervalId = null; }
  if(countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
  nextUpdateEl.textContent = 'Next update in: —';
}

// show error
function showError(msg){
  errorEl.textContent = msg;
  errorEl.classList.remove('hidden');
}

// small helpers
function capitalize(s){ if(!s) return s; return s.charAt(0).toUpperCase() + s.slice(1); }
function escapeHtml(str){ return String(str).replace(/[&<>"']/g, (m)=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

// simple visibility detection from description
function visibilityLow(desc){
  if(!desc) return false;
  return desc.includes('fog') || desc.includes('mist') || desc.includes('haze') || desc.includes('smoke') || desc.includes('sand');
}

// countdown display (ms -> human)
function startCountdown(ms){
  if(countdownTimer) clearInterval(countdownTimer);
  let remaining = ms;
  updateNextText(remaining);
  countdownTimer = setInterval(() => {
    remaining -= 1000;
    if(remaining <= 0){
      clearInterval(countdownTimer);
      countdownTimer = null;
      nextUpdateEl.textContent = 'Updating now...';
      return;
    }
    updateNextText(remaining);
  }, 1000);
}
function updateNextText(ms){
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000)/1000);
  nextUpdateEl.textContent = `Next update in: ${minutes}m ${seconds}s`;
}

// play beep using WebAudio
function playBeep(freq=660, duration=0.12){
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.value = 0.02; // low volume
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    setTimeout(()=>{ o.stop(); ctx.close(); }, duration*1000);
  } catch(e){
    // ignore if audio not allowed
    console.warn('Audio not available', e);
  }
}

