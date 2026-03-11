Weather Homepage — Quick README

Files included:
- index.html
- style.css
- script.js
- assets/logo.svg
- README.txt

How to use:
1. Obtain a free API key from OpenWeather: https://openweathermap.org/api
2. Open script.js and replace the line:
   const API_KEY = 'YOUR_OPENWEATHER_API_KEY';
   with your actual API key (string).
3. Open index.html in a browser (double-click). Allow location access when prompted.
4. Click "Get My Location Weather" to see current weather for your location.

Notes:
- This project uses the OpenWeather Current Weather API.
- For production, consider hiding the API key on a server (not in client-side JS).
- The UI uses a Glassmorphism style and is mobile responsive.
