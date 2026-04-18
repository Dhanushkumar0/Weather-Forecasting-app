/**
 * SkyCast | High-Quality Weather Dashboard
 * ------------------------------------------------------------
 */

// ==== CONFIGURATION & API ==== //
const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

// Asset URLs - Using high-reliability GitHub URLs
const BASE_TEX_URL = "https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/";
const EARTH_DAY = BASE_TEX_URL + "earth_atmos_2048.jpg";
const EARTH_NIGHT = BASE_TEX_URL + "earth_night_2048.jpg";
const EARTH_CLOUDS = BASE_TEX_URL + "earth_clouds_1024.png";

// ==== DOM ELEMENTS ==== //
const locationEl = document.getElementById("location");
const tempEl = document.getElementById("temp");
const descEl = document.getElementById("description");
const humidityEl = document.getElementById("humidity");
const windEl = document.getElementById("wind-speed");
const forecastGrid = document.getElementById("forecast-grid");
const dateEl = document.getElementById("current-date");

// ==== INITIALIZATION ==== //
document.addEventListener("DOMContentLoaded", () => {
    updateDateTime();
    initWeatherApp();
    
    // Using a more robust initiation for the globe
    const checkSizeAndInit = () => {
        const container = document.getElementById("globe-container");
        if (container && container.clientWidth > 0) {
            initGlobe();
        } else {
            setTimeout(checkSizeAndInit, 200);
        }
    };
    checkSizeAndInit();
    
    setInterval(updateDateTime, 1000);
});

function updateDateTime() {
    const now = new Date();
    dateEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + " | " + now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

// ==== WEATHER LOGIC ==== //
async function initWeatherApp() {
    try {
        const position = await new Promise((resolve, reject) => {
            if (!navigator.geolocation) reject("Geolocation failed");
            navigator.geolocation.getCurrentPosition(resolve, reject);
        });
        const { latitude, longitude } = position.coords;
        fetchAndDisplayWeather(latitude, longitude);
    } catch (err) {
        fetchAndDisplayWeather(51.5074, -0.1278); // London Fallback
    }
}

async function fetchAndDisplayWeather(lat, lon) {
    const params = new URLSearchParams({
        latitude: lat, longitude: lon, current_weather: true,
        daily: "weathercode,temperature_2m_max,temperature_2m_min",
        timezone: "auto", forecast_days: 6
    });
    try {
        const response = await fetch(`${OPEN_METEO_URL}?${params.toString()}`);
        const data = await response.json();
        updateCurrentWeatherUI(data);
        updateForecastUI(data);
    } catch (err) { console.error("Weather Error:", err); }
}

function updateCurrentWeatherUI(data) {
    const current = data.current_weather;
    locationEl.textContent = data.timezone.split("/").pop().replace("_", " ");
    tempEl.textContent = Math.round(current.temperature);
    descEl.textContent = weatherCodeToDescription(current.weathercode);
    windEl.textContent = `${current.windspeed} km/h`;
    humidityEl.textContent = `Live Updates`;
}

function updateForecastUI(data) {
    forecastGrid.innerHTML = "";
    const daily = data.daily;
    for (let i = 1; i < daily.time.length; i++) {
        const date = new Date(daily.time[i]);
        const dayName = date.toLocaleDateString(undefined, { weekday: 'short' });
        const avgTemp = Math.round((daily.temperature_2m_max[i] + daily.temperature_2m_min[i]) / 2);
        const iconCode = mapWeatherCodeToIcon(daily.weathercode[i]);
        const item = document.createElement("div");
        item.className = "forecast-item";
        item.innerHTML = `
            <span class="forecast-day">${dayName}</span>
            <img src="https://openweathermap.org/img/wn/${iconCode}@2x.png" class="forecast-icon">
            <span class="forecast-temp">${avgTemp}°C</span>
        `;
        forecastGrid.appendChild(item);
    }
}

function mapWeatherCodeToIcon(code) {
    if (code === 0) return "01d";
    if (code >= 1 && code <= 3) return "02d";
    return "03d";
}

function weatherCodeToDescription(code) {
    const codes = { 0: "Clear Sky", 1: "Mainly Clear", 2: "Partly Cloudy", 3: "Overcast", 45: "Foggy", 95: "Thunderstorm" };
    return codes[code] || "Conditions Syncing";
}

// ==== 3D GLOBE ENGINE ==== //
let scene, camera, renderer, globe, clouds;

function initGlobe() {
    if (typeof THREE === 'undefined') {
        console.error("CRITICAL: Three.js library not detected!");
        document.getElementById("globe-container").innerHTML = "<p style='padding:2rem; text-align:center;'>Unable to load 3D Engine. Check your internet connection.</p>";
        return;
    }

    const container = document.getElementById("globe-container");
    const width = container.clientWidth;
    const height = container.clientHeight;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 2.8;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Dynamic Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xffffff, 1.3);
    sunLight.position.set(5, 3, 5);
    scene.add(sunLight);

    // Global Starfield
    const starGeom = new THREE.BufferGeometry();
    const starCount = 6000;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i++) starPos[i] = (Math.random() - 0.5) * 40;
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMaterial = new THREE.PointsMaterial({ color: 0xffffff, size: 0.012 });
    scene.add(new THREE.Points(starGeom, starMaterial));

    // High-Res Texture Loader
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    // 1. Earth Body
    const dayTex = loader.load(EARTH_DAY);
    const nightTex = loader.load(EARTH_NIGHT);
    
    const globeGeom = new THREE.SphereGeometry(1, 64, 64);
    const globeMat = new THREE.MeshStandardMaterial({
        map: dayTex,
        emissiveMap: nightTex,
        emissive: new THREE.Color(0xffff88),
        emissiveIntensity: 0.25,
        roughness: 0.7,
        metalness: 0.1
    });
    globe = new THREE.Mesh(globeGeom, globeMat);
    scene.add(globe);

    // 2. Translucent Clouds
    const cloudTex = loader.load(EARTH_CLOUDS);
    const cloudGeom = new THREE.SphereGeometry(1.018, 64, 64);
    const cloudMat = new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending
    });
    clouds = new THREE.Mesh(cloudGeom, cloudMat);
    scene.add(clouds);

    // 3. Atmosphere Glow (Fresnel-like)
    const atmoGeom = new THREE.SphereGeometry(1.035, 64, 64);
    const atmoMat = new THREE.MeshStandardMaterial({
        color: 0xFF4B4B, // Thematic Red
        transparent: true,
        opacity: 0.1,
        side: THREE.BackSide
    });
    scene.add(new THREE.Mesh(atmoGeom, atmoMat));

    // User Interaction
    let mouseX = 0, mouseY = 0;
    container.addEventListener('mousemove', (e) => {
        const rect = container.getBoundingClientRect();
        mouseX = (e.clientX - rect.left - width / 2) / 1000;
        mouseY = (e.clientY - rect.top - height / 2) / 1000;
    });

    const animate = () => {
        requestAnimationFrame(animate);
        
        if (globe) {
            globe.rotation.y += 0.0018;
            globe.rotation.x += 0.05 * (mouseY * 0.4 - globe.rotation.x);
            globe.rotation.y += 0.05 * (mouseX * 0.4 - globe.rotation.y);
            
            if (clouds) {
                clouds.rotation.y += 0.0022; // Drifts slightly faster
                clouds.rotation.x = globe.rotation.x;
            }
        }
        
        renderer.render(scene, camera);
    };
    animate();

    // Universal Responsive Logic
    window.addEventListener('resize', () => {
        if (!container) return;
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
}
