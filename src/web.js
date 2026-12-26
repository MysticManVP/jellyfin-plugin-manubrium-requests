// The request screen inside Jellyfin's own web page. Added by the Manubrium Requests plugin (WebPage.cs).
// Text from the server is only ever set as text, never as HTML.
(function () {
  'use strict';
  if (window.manubriumRequests) return;
  window.manubriumRequests = true;

  var BASE = 'Manubrium/Requests';
  var LABELS = { requested: 'Requested', processing: 'On its way', partial: 'Partly here', available: 'In your library', blocked: 'Not available' };
  // drawings from Seerr (MIT License): https://github.com/seerr-team/seerr
  var RATINGS = {
    critics: '<svg viewBox="0 0 560 560" xmlns="http://www.w3.org/2000/svg"><path d="m478.29 296.98c-3.99-63.966-36.52-111.82-85.468-138.58 0.278 1.56-1.109 3.508-2.688 2.818-32.016-14.006-86.328 31.32-124.28 7.584 0.285 8.519-1.378 50.072-59.914 52.483-1.382 0.056-2.142-1.355-1.268-2.354 7.828-8.929 15.732-31.535 4.367-43.586-24.338 21.81-38.472 30.017-85.138 19.186-29.878 31.241-46.809 74-43.485 127.26 6.78 108.74 108.63 170.89 211.19 164.49 102.56-6.395 193.47-80.572 186.68-189.31" fill="#FA320A"/><path d="M291.375 132.293c21.075-5.023 81.693-.49 101.114 25.274 1.166 1.545-.475 4.468-2.355 3.648-32.016-14.006-86.328 31.32-124.282 7.584.285 8.519-1.378 50.072-59.914 52.483-1.382.056-2.142-1.355-1.268-2.354 7.828-8.929 15.73-31.535 4.367-43.586-26.512 23.758-40.884 31.392-98.426 15.838-1.883-.508-1.241-3.535.762-4.298 10.876-4.157 35.515-22.361 58.824-30.385 4.438-1.526 8.862-2.71 13.18-3.4-25.665-2.293-37.235-5.862-53.559-3.4-1.789.27-3.004-1.813-1.895-3.241 21.995-28.332 62.513-36.888 87.512-21.837-15.41-19.094-27.48-34.321-27.48-34.321l28.601-16.246s11.817 26.4 20.414 45.614c21.275-31.435 60.86-34.336 77.585-12.033.992 1.326-.045 3.21-1.702 3.171-13.612-.331-21.107 12.05-21.675 21.466l.197.023" fill="#00912D"/></svg>',
    criticsBad: '<svg viewBox="0 0 560 560" xmlns="http://www.w3.org/2000/svg"><path d="M445.185 444.684c-79.369 4.167-95.587-86.652-126.726-86.006-13.268.279-23.726 14.151-19.133 30.32 2.525 8.888 9.53 21.923 13.944 30.011 15.57 28.544-7.447 60.845-34.383 63.577-44.76 4.54-63.433-21.426-62.278-48.007 1.3-29.84 26.6-60.331.65-73.305-27.194-13.597-49.301 39.572-75.325 51.439-23.553 10.741-56.248 2.413-67.872-23.741-8.164-18.379-6.68-53.768 29.67-67.27 22.706-8.433 73.305 11.029 75.9-13.623 2.992-28.416-53.155-30.812-70.06-37.626-29.912-12.055-47.567-37.85-33.734-65.522 10.378-20.757 40.915-29.203 64.223-20.11 27.922 10.892 32.404 39.853 46.71 51.897 12.324 10.38 29.19 11.68 40.22 4.543 8.135-5.265 10.843-16.828 7.774-27.39-4.07-14.023-14.875-22.773-25.415-31.346-18.758-15.249-45.24-28.36-29.222-69.983 13.13-34.11 51.642-35.34 51.642-35.34 15.3-1.72 29.002 2.9 40.167 12.875 14.927 13.335 17.834 31.16 15.336 50.176-2.283 17.358-8.426 32.56-11.63 49.759-3.717 19.966 6.954 40.086 27.249 40.869 26.694 1.031 34.698-19.486 37.964-32.492 4.782-19.028 11.058-36.694 28.718-47.82 25.346-15.97 60.552-12.47 76.886 18.222 12.92 24.284 8.772 57.715-11.047 75.97-8.892 8.188-19.584 11.075-31.148 11.156-16.585.117-33.162-.29-48.556 7.471-10.48 5.281-15.047 13.888-15.045 25.423 0 11.242 5.853 18.585 15.336 23.363 17.86 9.003 37.577 10.843 56.871 14.222 27.98 4.9 52.581 14.755 68.375 40.72.142.228.28.458.415.69 18.139 30.741-.831 75.005-36.476 76.878" fill="#0AC855"/></svg>',
    audience: '<svg viewBox="0 0 560 560" xmlns="http://www.w3.org/2000/svg"><path fill="#fff" d="M370.57 474.214l23.466-237.956c14.93-4.796 29.498-11.15 40.23-20.262L404.16 446.278c-6.748 10.248-19.863 20.86-33.59 27.936zm-78.197 21.631l2.947-244.528c20.894-.599 47.933-3.43 70.97-8.346l-19.07 241.17c-22.724 7.518-35.934 9.848-54.847 11.704zm-99.694-252.874c23.038 4.916 50.077 7.747 70.971 8.346l2.948 244.528c-18.914-1.856-32.123-4.186-54.847-11.705l-19.072-241.17zm-67.974-26.975c10.732 9.112 25.3 15.466 40.23 20.262l23.464 237.956c-13.726-7.075-26.84-17.688-33.59-27.936l-30.104-230.282z"/><path fill="gold" d="M118.905 157.445c1.357 28.827 72.771 51.677 160.578 51.176 76.687-.438 140.659-18.546 156.329-42.336a22.976 22.976 0 00-14.058-7.426c.06-.7.098-1.406.095-2.122-.065-11.4-8.429-20.788-19.327-22.54.287-1.474.438-2.999.43-4.559-.072-12.696-10.426-22.928-23.124-22.856-.287.001-.568.036-.853.049a22.911 22.911 0 001.254-7.56c-.074-12.697-10.425-22.93-23.123-22.858a22.914 22.914 0 00-8.247 1.6c-3.632-6.835-10.606-11.6-18.737-12.149-1.416-11.4-11.157-20.195-22.93-20.129-7.41.042-13.963 3.6-18.136 9.065-4.233-4.605-10.3-7.494-17.047-7.456-12.698.072-22.932 10.424-22.86 23.118a22.983 22.983 0 001.115 6.946 22.918 22.918 0 00-13.07 7.459c-2.644-9.847-11.637-17.084-22.314-17.024-9.975.057-18.406 6.47-21.537 15.366-8.474 3.426-14.439 11.738-14.383 21.433.012 2.154.342 4.227.907 6.202a22.876 22.876 0 00-9.328-1.932c-10.012.058-18.47 6.516-21.574 15.465a22.83 22.83 0 00-9.788-2.149c-12.698.072-22.934 10.422-22.86 23.118a22.833 22.833 0 003.159 11.463c-.202.203-.379.426-.571.636"/><path fill="#FA320A" d="M404.161 446.278c-6.749 10.248-19.864 20.86-33.59 27.936l23.465-237.956c14.93-4.796 29.498-11.15 40.23-20.262L404.16 446.278zM347.22 484.14c-22.723 7.519-35.934 9.85-54.847 11.705l2.947-244.528c20.894-.599 47.933-3.43 70.973-8.346L347.22 484.14zm-135.47 0l-19.07-241.17c23.037 4.917 50.076 7.748 70.97 8.347l2.948 244.528c-18.914-1.856-32.123-4.186-54.847-11.705zm-56.94-37.862l-30.105-230.282c10.732 9.112 25.3 15.466 40.23 20.262l23.464 237.956c-13.726-7.075-26.84-17.688-33.588-27.936zm247.668-321.143c.298 1.453.465 2.955.473 4.498a23.018 23.018 0 01-.43 4.56c10.9 1.749 19.263 11.137 19.328 22.54a23.59 23.59 0 01-.095 2.12 22.976 22.976 0 0114.058 7.425c-15.669 23.792-79.642 41.9-156.327 42.34-87.807.502-159.221-22.346-160.58-51.175.192-.208.37-.433.57-.634-1.355-2.311-2.29-4.887-2.773-7.62-8.408 7.979-13.495 14.412-12.6 23.78.085 1.251 37.196 266.911 37.196 266.911 4.282 42.075 65.391 75.703 138.187 76.12 72.796-.417 133.907-34.045 138.187-76.12 0 0 37.11-265.66 37.197-266.912 1.777-18.736-20.15-35.745-52.39-47.833z"/></svg>',
    audienceBad: '<svg viewBox="0 0 560 560" xmlns="http://www.w3.org/2000/svg"><g transform="translate(33 140)"><path d="m43.802 267.32l237.94 23.482c4.7937 14.937 11.149 29.517 20.259 40.256l-230.27-30.125c-10.248-6.7519-20.861-19.877-27.936-33.612zm222.88-75.298c0.60053 20.906 3.4316 47.964 8.3462 71.017l-241.15-19.083c-7.518-22.739-9.8466-35.959-11.704-54.885l244.51 2.951zm8.3462-102.71c-4.9146 23.053-7.7456 50.111-8.3462 71.017l-244.51 2.951c1.8576-18.926 4.1862-32.146 11.704-54.885l241.15-19.083zm26.973-68.019c-9.1095 10.74-15.465 25.318-20.259 40.257l-237.94 23.48c7.0751-13.735 17.689-26.859 27.936-33.612l230.27-30.125z" fill="#fff"/><path d="m303.57 264.67c3.155-7.8209 14.337-12.586 22.367-12.028 8.5825 0.59581 17.699 9.6258 19.292 18.507 0.29589-0.32244 0.60578-0.62735 0.92093-0.92701 2.7558-2.6356 6.2084-4.3845 9.9867-4.8664-0.57777-2.562-0.71609-5.3045-0.3204-8.1188 1.3954-9.901 9.3336-17.326 18.422-17.252 5.8652 0.047314 11.011 3.0509 14.364 7.6649 0.29939-0.37501 0.6303-0.71848 0.95245-1.069 3.8343-19.991 6.2644-42.578 6.8177-66.547 1.8996-82.42-18.993-149.75-46.663-150.39-27.672-0.63962-51.644 65.656-53.544 148.08 0 0-1.4654 30.062 7.4042 86.951" fill="#00641E"/><path d="m490.91 354.8c1.6353-2.732 2.5492-6.0072 2.4862-9.4874 0.5305-11.245-7.1819-21.439-17.913-20.31 0.3099-1.2862 0.51299-2.6233 0.59178-4.0024 0.64255-11.264-7.1188-20.972-17.337-21.682-0.2241-0.014019-0.44471-0.021029-0.66706-0.028039 1.0627-2.795 1.5897-5.916 1.4024-9.2228-0.52875-9.3717-6.9858-17.268-15.386-18.822-3.0342-0.56076-5.9773-0.28213-8.6718 0.65188-2.5457-6.277-7.8909-10.933-14.393-11.916-0.51474-10.192-7.8699-18.58-17.34-19.238-5.9545-0.41356-11.426 2.3237-15.085 6.9061-3.3528-4.614-8.4985-7.6158-14.364-7.6632-9.0885-0.075352-17.027 7.3495-18.422 17.252-0.39569 2.8126-0.25737 5.555 0.3204 8.1188-3.7783 0.48015-7.2309 2.2308-9.9867 4.8646-0.31515 0.29966-0.62504 0.60457-0.92093 0.92701-1.5932-8.8811-10.71-17.909-19.292-18.507-8.0293-0.55726-19.357 4.3249-22.367 12.028 1.3201 13.434 9.71 50.053 40.055 82.903l0.26963 0.019276c2.9256 2.6496 6.7459 4.1093 10.818 3.7466 2.5247-0.22606 4.8498-1.1303 6.8527-2.5252l0.48848 0.033295c2.67 1.8558 5.8793 2.8266 9.2706 2.5252 1.2956-0.11566 2.5317-0.42758 3.7065-0.87269 2.9064 6.0142 9.3879 9.901 16.622 9.2631 5.6026-0.49417 10.365-3.5959 13.164-7.9611l0.90692 0.063086c2.7961 2.774 6.513 4.3897 10.522 4.2688 3.3143 5.0188 9.4019 8.1065 16.12 7.516 2.5299-0.22255 4.8918-0.95505 6.998-2.0643 3.5139 4.3266 9.2811 6.8991 15.609 6.3419 6.2557-0.5485 11.54-4.02 14.414-8.8197 2.8241 2.2693 6.3625 3.4872 10.12 3.1525 3.6452-0.32594 6.8842-2.0485 9.3179-4.6543l0.40619 0.028038c0.55326-0.80259 1.026-1.6245 1.4654-2.4533 0.010505-0.015772 0.019259-0.033296 0.028014-0.049067 0.059527-0.1104 0.13306-0.21905 0.18909-0.3312" fill="#FFD700"/><path d="m281.75 61.547l-237.94 23.48c7.0751-13.735 17.689-26.859 27.936-33.612l230.27-30.125c-9.1095 10.74-15.465 25.318-20.259 40.257zm20.259 269.51l-230.27-30.125c-10.248-6.7519-20.861-19.877-27.936-33.611l237.94 23.48c4.7937 14.937 11.149 29.517 20.259 40.256zm-268.13-87.102c-7.518-22.739-9.8466-35.957-11.704-54.885l244.51 2.951c0.60053 20.906 3.4316 47.964 8.3462 71.017l-241.15-19.083zm0-135.56l241.15-19.083c-4.9146 23.053-7.7456 50.111-8.3462 71.019l-244.51 2.9493c1.8576-18.926 4.1862-32.146 11.704-54.885zm344.72-82.679c-15.255-17.778-26.206-26.124-35.587-25.04-1.7491 0.22255-266.89 37.222-266.89 37.222-42.074 4.2828-75.7 65.432-76.117 138.28 0.4167 72.843 34.043 133.99 76.117 138.28 0 0 265.64 37.135 266.89 37.221 2.2183-0.014019 4.4086-0.31192 6.5673-0.86568-2.101-0.6256-4.0391-1.7208-5.6867-3.2139l-0.26963-0.019276c-30.345-32.848-38.735-69.47-40.055-82.903 0.003501-0.010514 0.010505-0.019276 0.014006-0.02979-0.003501 0.010514-0.010505 0.019276-0.014006 0.02979-8.8697-56.889-7.4042-86.951-7.4042-86.951 1.8996-82.42 25.872-148.72 53.544-148.08 27.67 0.63962 48.562 67.973 46.663 150.39-0.55326 23.969-2.9834 46.556-6.8177 66.547 3.9393-4.3512 9.2233-6.1842 14.133-5.8372 0.90342 0.064838 1.7823 0.2173 2.6437 0.41531 16.804-92.03-0.81238-181.89-27.729-215.44z" fill="#04A53C"/></g></svg>',
    imdb: '<svg version="1.1" viewBox="0 0 575 289.83" xmlns="http://www.w3.org/2000/svg"><path fill="#f6c700" d="m575 24.91c-1.56-12.76-11.03-22.93-23.09-24.91h-528.59c-13.21 2.17-23.32 14.16-23.32 28.61v232.25c0 16 12.37 28.97 27.64 28.97h519.95c14.06 0 25.67-11.01 27.41-25.26v-239.66z"/><path stroke="#000" d="m69.35 58.24h45.63v175.65h-45.63v-175.65z"/><path stroke="#000" d="m201.2 139.15c-3.92-26.77-6.1-41.65-6.53-44.62-1.91-14.33-3.73-26.8-5.47-37.44h-59.16v175.65h39.97l0.14-115.98 16.82 115.98h28.47l15.95-118.56 0.15 118.56h39.84v-175.65h-59.61l-10.57 82.06z"/><path stroke="#000" d="m346.71 93.63c0.5 2.24 0.76 7.32 0.76 15.26v68.1c0 11.69-0.76 18.85-2.27 21.49-1.52 2.64-5.56 3.95-12.11 3.95v-115.3c4.97 0 8.36 0.53 10.16 1.57 1.8 1.05 2.96 2.69 3.46 4.93zm20.61 137.32c5.43-1.19 9.99-3.29 13.69-6.28 3.69-3 6.28-7.15 7.76-12.46 1.49-5.3 2.37-15.83 2.37-31.58v-61.68c0-16.62-0.65-27.76-1.66-33.42-1.02-5.67-3.55-10.82-7.6-15.44-4.06-4.62-9.98-7.94-17.76-9.96-7.79-2.02-20.49-3.04-42.58-3.04h-34.04v175.65h55.28c12.74-0.4 20.92-0.99 24.54-1.79z"/><path stroke="#000" d="m464.76 204.7c-0.84 2.23-4.52 3.36-7.3 3.36-2.72 0-4.53-1.08-5.45-3.25-0.92-2.16-1.37-7.09-1.37-14.81v-46.42c0-8 0.4-12.99 1.21-14.98 0.8-1.97 2.56-2.97 5.28-2.97 2.78 0 6.51 1.13 7.47 3.4 0.95 2.27 1.43 7.12 1.43 14.55v45.01c-0.29 9.25-0.71 14.62-1.27 16.11zm-58.08 26.51h41.08c1.71-6.71 2.65-10.44 2.84-11.19 3.72 4.5 7.81 7.88 12.3 10.12 4.47 2.25 11.16 3.37 16.34 3.37 7.21 0 13.43-1.89 18.68-5.68 5.24-3.78 8.58-8.26 10-13.41 1.42-5.16 2.13-13 2.13-23.54v-49.28c0-10.6-0.24-17.52-0.71-20.77s-1.87-6.56-4.2-9.95-5.72-6.02-10.16-7.9-9.68-2.82-15.72-2.82c-5.25 0-11.97 1.05-16.45 3.12-4.47 2.07-8.53 5.21-12.17 9.42v-57.14h-43.96v175.65z"/></svg>',
    tmdb: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190.24 81.52"><defs><linearGradient id="a" y1="40.76" x2="190.24" y2="40.76" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#90cea1"/><stop offset=".56" stop-color="#3cbec9"/><stop offset="1" stop-color="#00b3e5"/></linearGradient></defs><path d="M105.67 36.06h66.9a17.67 17.67 0 0017.67-17.66A17.67 17.67 0 00172.57.73h-66.9A17.67 17.67 0 0088 18.4a17.67 17.67 0 0017.67 17.66zm-88 45h76.9a17.67 17.67 0 0017.67-17.66 17.67 17.67 0 00-17.67-17.67h-76.9A17.67 17.67 0 000 63.4a17.67 17.67 0 0017.67 17.66zm-7.26-45.64h7.8V6.92h10.1V0h-28v6.9h10.1zm28.1 0h7.8V8.25h.1l9 27.15h6l9.3-27.15h.1V35.4h7.8V0H66.76l-8.2 23.1h-.1L50.31 0h-11.8zm113.92 20.25a15.07 15.07 0 00-4.52-5.52 18.57 18.57 0 00-6.68-3.08 33.54 33.54 0 00-8.07-1h-11.7v35.4h12.75a24.58 24.58 0 007.55-1.15 19.34 19.34 0 006.35-3.32 16.27 16.27 0 004.37-5.5 16.91 16.91 0 001.63-7.58 18.5 18.5 0 00-1.68-8.25zM145 68.6a8.8 8.8 0 01-2.64 3.4 10.7 10.7 0 01-4 1.82 21.57 21.57 0 01-5 .55h-4.05v-21h4.6a17 17 0 014.67.63 11.66 11.66 0 013.88 1.87A9.14 9.14 0 01145 59a9.87 9.87 0 011 4.52 11.89 11.89 0 01-1 5.08zm44.63-.13a8 8 0 00-1.58-2.62 8.38 8.38 0 00-2.42-1.85 10.31 10.31 0 00-3.17-1v-.1a9.22 9.22 0 004.42-2.82 7.43 7.43 0 001.68-5 8.42 8.42 0 00-1.15-4.65 8.09 8.09 0 00-3-2.72 12.56 12.56 0 00-4.18-1.3 32.84 32.84 0 00-4.62-.33h-13.2v35.4h14.5a22.41 22.41 0 004.72-.5 13.53 13.53 0 004.28-1.65 9.42 9.42 0 003.1-3 8.52 8.52 0 001.2-4.68 9.39 9.39 0 00-.55-3.18zm-19.42-15.75h5.3a10 10 0 011.85.18 6.18 6.18 0 011.7.57 3.39 3.39 0 011.22 1.13 3.22 3.22 0 01.48 1.82 3.63 3.63 0 01-.43 1.8 3.4 3.4 0 01-1.12 1.2 4.92 4.92 0 01-1.58.65 7.51 7.51 0 01-1.77.2h-5.65zm11.72 20a3.9 3.9 0 01-1.22 1.3 4.64 4.64 0 01-1.68.7 8.18 8.18 0 01-1.82.2h-7v-8h5.9a15.35 15.35 0 012 .15 8.47 8.47 0 012.05.55 4 4 0 011.57 1.18 3.11 3.11 0 01.63 2 3.71 3.71 0 01-.43 1.92z" fill="url(#a)"/></svg>',
  };
  var DAYS = { theaters: 'In theaters', digital: 'Digital release', disc: 'Disc release', release: '', first: 'First aired', next: 'Next episode' };
  var can = null; // what the signed-in person may ask for
  var who = '';
  var button = null;
  var screen = null; // the open screen

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (tag === 'button') e.type = 'button';
    return e;
  }
  function call(path, query, body) {
    var api = window.ApiClient;
    return api
      .ajax({
        type: body ? 'POST' : 'GET',
        url: api.getUrl(BASE + path, query),
        dataType: 'json',
        contentType: body ? 'application/json' : undefined,
        data: body ? JSON.stringify(body) : undefined,
      })
      .catch(function (r) {
        var text = r && r.text && r.status ? r.text() : Promise.resolve('');
        return text.then(function (t) {
          var e = new Error(t && t.length < 200 && t[0] !== '<' ? t : 'Could not reach the server.');
          e.status = r && r.status;
          throw e;
        });
      });
  }
  function what() {
    return can && can.Movies && !can.Shows ? 'movies' : can && can.Shows && !can.Movies ? 'shows' : 'movies or shows';
  }
  function picture(path, size) {
    if (!/^\/[\w-]+\.(jpg|png|webp)$/.test(path || '')) return '';
    var img = el('img');
    img.alt = '';
    img.src = 'https://image.tmdb.org/t/p/' + size + path;
    img.onerror = function () { img.remove(); };
    return img;
  }
  function poster(t) {
    var box = el('div', 'mrq-poster');
    var img = picture(t.Poster, 'w342');
    if (img) img.loading = 'lazy';
    box.append(el('span', '', t.Name), img);
    return box;
  }
  function rating(icon, name, text) {
    var box = el('span', 'mrq-rate');
    var img = el('img');
    img.alt = name;
    img.src = 'data:image/svg+xml,' + encodeURIComponent(RATINGS[icon]);
    box.title = name;
    box.append(img, el('span', '', text));
    return box;
  }
  function day(text) {
    return new Date(text + 'T00:00:00Z').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  }
  function toast(text) {
    var t = el('div', 'mrq-toast', text);
    t.setAttribute('role', 'status');
    document.body.append(t);
    setTimeout(function () { t.remove(); }, 5000);
  }

  // ---------- the screen ----------
  function openScreen() {
    if (screen) return;
    var before = document.activeElement;
    var root = el('div', 'mrq-screen');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Add ' + what());
    var head = el('div', 'mrq-head');
    var shut = el('button', 'mrq-close', '×');
    shut.setAttribute('aria-label', 'Close');
    head.append(el('h1', '', 'Add ' + what()), shut);
    var input = el('input', 'mrq-search');
    input.type = 'search';
    input.maxLength = 100;
    input.placeholder = 'Search for ' + what() + ' to add…';
    input.setAttribute('aria-label', input.placeholder);
    var title = el('h2', '', '');
    var grid = el('div', 'mrq-grid');
    var note = el('div', 'mrq-note');
    var end = el('div'); // coming near this loads the next page
    root.append(head, input, title, grid, end, note);

    var run = 0; // answers to an older search are ignored
    var page = 1;
    var ready = false; // there is another page and nothing is loading
    var dry = 0; // pages in a row that brought nothing new
    var seen = {};
    var timer;
    var dialog = null;

    function load(first) {
      var q = input.value.trim();
      if (q.length < 2) q = '';
      var mine = first ? ++run : run;
      if (first) {
        page = 1;
        dry = 0;
        seen = {};
      }
      ready = false;
      note.textContent = 'Loading…';
      call(q ? '/Search' : '/Trending', q ? { query: q, page: page } : { page: page }).then(
        function (r) {
          if (mine !== run || !screen) return;
          if (first) grid.replaceChildren();
          title.textContent = q ? 'Results' : 'Popular right now';
          var before = grid.children.length;
          r.Results.forEach(function (t) {
            if (seen[t.Type + t.Id]) return;
            seen[t.Type + t.Id] = true;
            grid.append(card(t));
          });
          note.textContent = grid.children.length ? '' : q ? 'No results for “' + q + '”.' : 'Nothing to show right now. Try searching.';
          dry = grid.children.length > before ? 0 : dry + 1;
          ready = page < Math.min(r.TotalPages, 500) && dry < 5; // the server takes pages up to 500
          // watching again reports right away if the end is still in reach
          near.unobserve(end);
          if (ready) near.observe(end);
        },
        function (e) {
          if (mine !== run || !screen) return;
          if (first) {
            grid.replaceChildren();
            title.textContent = '';
          } else page--;
          note.textContent = e.message + ' ';
          var again = el('button', 'mrq-btn', 'Try again');
          again.onclick = function () {
            if (!first) page++;
            note.textContent = '';
            load(first);
          };
          note.append(again);
        },
      );
    }
    var near = new IntersectionObserver(
      function (e) {
        if (!ready || !e[e.length - 1].isIntersecting) return;
        page++;
        load(false);
      },
      { root: root, rootMargin: '1200px' },
    );
    function card(t) {
      var c = el('button', 'mrq-card');
      var p = poster(t);
      var state = el('span', 'mrq-state');
      function mark() {
        state.textContent = LABELS[t.State] || '';
        state.hidden = !LABELS[t.State];
      }
      mark();
      p.append(state);
      c.append(p, el('div', 'mrq-name', t.Name), el('div', 'mrq-sub', [t.Type === 'tv' ? 'Show' : 'Movie', t.Year].filter(Boolean).join(' · ')));
      c.onclick = function () { ask(t, mark, c); };
      return c;
    }

    // ---------- one title ----------
    function ask(t, mark, from) {
      var tv = t.Type === 'tv';
      var busy = false;
      var picked = [];
      var free = [];
      var back = el('div', 'mrq-back');
      var box = el('div', 'mrq-box');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', t.Name);
      box.tabIndex = -1;
      var body = el('div', 'mrq-body');
      var sub = [tv ? 'Show' : 'Movie', t.Year, LABELS[t.State]].filter(Boolean).join(' · ');
      var list = el('div', 'mrq-seasons');
      var error = el('div', 'mrq-error');
      error.setAttribute('role', 'alert');
      var cancel = el('button', 'mrq-btn', 'Cancel');
      var go = el('button', 'mrq-btn mrq-go', 'Request');
      var bar = el('div', 'mrq-bar');
      bar.append(cancel, go);
      var art = el('div', 'mrq-art');
      art.append(picture(t.Poster, 'w342')); // blurred, until the wide picture is here
      var name = el('div', 'mrq-title');
      name.append(el('h2', '', t.Name), el('div', 'mrq-sub', sub));
      var top = el('div', 'mrq-top');
      top.append(poster(t), name);
      var rates = el('div', 'mrq-rates');
      var chips = el('div', 'mrq-chips');
      var facts = el('div', 'mrq-sub');
      var scroll = el('div', 'mrq-scroll');
      body.append(rates, chips, el('p', '', t.Overview || 'No description.'), facts, list);
      scroll.append(art, top, body);
      box.append(scroll, error, bar);
      back.append(box);

      // Extras: without them (an older plugin, Seerr being slow) the rest works as it is.
      var path = (tv ? '/Shows/' : '/Movies/') + t.Id;
      var none = function () { return null; };
      var about = call(path).catch(none);
      var scores = call(path + '/Ratings').catch(none);
      about.then(function (a) {
        if (!a) return;
        var wide = picture(a.Backdrop, 'w1280');
        if (wide) {
          wide.className = 'mrq-wide';
          wide.onload = function () { wide.classList.add('on'); };
          art.append(wide);
        }
        var length = a.Minutes ? [a.Minutes >= 60 && Math.floor(a.Minutes / 60) + 'h', a.Minutes % 60 && (a.Minutes % 60) + 'm'].filter(Boolean).join(' ') : a.Seasons ? a.Seasons + (a.Seasons === 1 ? ' season' : ' seasons') : '';
        [a.Rated, length].concat(a.Genres).filter(Boolean).forEach(function (x) { chips.append(el('span', '', x)); });
        facts.textContent = [a.Status].concat(a.Dates.map(function (d) { return ((DAYS[d.Kind] || '') + ' ' + day(d.Day)).trim(); })).filter(Boolean).join(' · ');
      });
      Promise.all([about, scores]).then(function (all) {
        var a = all[0] || {};
        var r = all[1] || {};
        if (r.Critics != null) rates.append(rating(r.CriticsFresh ? 'critics' : 'criticsBad', 'Rotten Tomatoes critics', r.Critics + '%'));
        if (r.Audience != null) rates.append(rating(r.AudienceFresh ? 'audience' : 'audienceBad', 'Rotten Tomatoes audience', r.Audience + '%'));
        if (r.Imdb != null) rates.append(rating('imdb', 'IMDb', r.Imdb.toFixed(1)));
        if (a.Tmdb != null) rates.append(rating('tmdb', 'TMDB', a.Tmdb + '%'));
        rates.classList.add('done');
      });

      function close() {
        if (busy) return;
        back.remove();
        dialog = null;
        from.focus({ preventScroll: true });
      }
      function draw() {
        go.disabled = busy || (tv && !picked.length);
        cancel.disabled = busy;
        go.textContent = busy ? 'Requesting…' : tv && picked.length > 1 ? 'Request ' + picked.length + ' seasons' : 'Request';
      }
      function finish(text, state) {
        busy = false;
        if (!(t.State === 'partial' || t.State === 'available')) t.State = state;
        mark();
        toast(text);
        close();
      }
      function seasons() {
        list.replaceChildren(el('div', 'mrq-sub', 'Loading seasons…'));
        error.textContent = '';
        call('/Shows/' + t.Id + '/Seasons').then(
          function (all) {
            free = all.filter(function (s) { return s.State === 'none'; }).map(function (s) { return s.Number; });
            if (free.length === 1) picked = free.slice();
            list.replaceChildren();
            var head = el('div', 'mrq-list');
            head.append(el('b', '', 'Seasons'));
            if (all.length) list.append(head);
            if (!all.length) list.append(el('div', 'mrq-sub', 'No seasons are out yet.'));
            var boxes = [];
            if (free.length > 1) {
              var every = el('button', 'mrq-link', 'Select all');
              every.onclick = function () {
                var on = picked.length !== free.length;
                picked = on ? free.slice() : [];
                boxes.forEach(function (b) { b.checked = on; });
                every.textContent = on ? 'Clear all' : 'Select all';
                draw();
              };
              head.append(every);
            }
            all.forEach(function (s) {
              var row = el('label', 'mrq-season');
              var tick = el('input');
              tick.type = 'checkbox';
              tick.disabled = s.State !== 'none';
              tick.checked = picked.indexOf(s.Number) >= 0;
              if (!tick.disabled) boxes.push(tick);
              tick.onchange = function () {
                picked = picked.filter(function (n) { return n !== s.Number; });
                if (tick.checked) picked.push(s.Number);
                if (every) every.textContent = picked.length === free.length ? 'Clear all' : 'Select all';
                draw();
              };
              row.append(tick, el('span', '', s.Name), el('span', 'mrq-sub', LABELS[s.State] || s.Episodes + (s.Episodes === 1 ? ' episode' : ' episodes')));
              list.append(row);
            });
            go.hidden = !free.length;
            draw();
          },
          function (e) {
            list.replaceChildren();
            error.textContent = e.message + ' ';
            var again = el('button', 'mrq-link', 'Try again');
            again.onclick = seasons;
            error.append(again);
          },
        );
      }
      go.onclick = function () {
        if (busy) return;
        busy = true;
        error.textContent = '';
        draw();
        call('', null, { Type: t.Type, Id: t.Id, Seasons: tv ? picked.slice().sort(function (a, b) { return a - b; }) : undefined }).then(
          function (r) {
            finish(r.Approved ? t.Name + ' is on its way.' : t.Name + " was requested. It's waiting for approval.", r.Approved ? 'processing' : 'requested');
          },
          function (e) {
            if (e.status === 409) return finish(e.message, t.State === 'none' ? 'requested' : t.State);
            busy = false;
            error.textContent = e.message;
            draw();
          },
        );
      };
      cancel.onclick = close;
      back.onclick = function (e) { if (e.target === back) close(); };
      go.hidden = t.State === 'blocked' || (!tv && t.State !== 'none');
      if (go.hidden) cancel.textContent = 'Close';
      dialog = close;
      root.append(back);
      box.focus();
      draw();
      if (tv && t.State !== 'blocked') seasons();
    }

    function close() {
      clearTimeout(timer);
      near.disconnect();
      root.remove();
      screen = null;
      if (before && before.isConnected) before.focus({ preventScroll: true });
    }
    // Jellyfin has its own keys (arrows, space, letters); they must not act while typing here.
    ['keydown', 'keyup', 'keypress'].forEach(function (n) {
      root.addEventListener(n, function (e) {
        e.stopPropagation();
        if (n !== 'keydown') return;
        if (e.key === 'Escape') return dialog ? dialog() : close();
        if (e.key !== 'Tab') return;
        var inside = [].filter.call((dialog ? root.querySelector('.mrq-box') : root).querySelectorAll('button,input'), function (x) { return !x.disabled && x.offsetParent; });
        var end = e.shiftKey ? inside[0] : inside[inside.length - 1];
        if (!inside.length || (document.activeElement !== end && root.contains(document.activeElement))) return;
        e.preventDefault();
        inside[e.shiftKey ? inside.length - 1 : 0].focus();
      });
    });
    shut.onclick = close;
    input.oninput = function () {
      clearTimeout(timer);
      timer = setTimeout(function () { load(true); }, 350);
    };
    screen = close;
    document.body.append(root);
    input.focus();
    load(true);
  }

  // ---------- the button ----------
  function place() {
    var bar = document.querySelector('header.MuiAppBar-root');
    var at = null;
    if (bar) {
      var near = bar.querySelector('a[href*="#/search"], [aria-controls="app-sync-play-menu"], [aria-controls="app-remote-play-menu"]');
      at = near && near.parentElement;
    } else {
      at = document.querySelector('.skinHeader .headerRight');
    }
    if (document.documentElement.classList.contains('layout-tv')) at = null;
    if (!can || (!can.Movies && !can.Shows) || !at) {
      if (button) button.remove();
      return;
    }
    if (!button) {
      button = el('button', 'mrq-add');
      var plus = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      plus.setAttribute('viewBox', '0 0 16 16');
      plus.setAttribute('aria-hidden', 'true');
      var line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', 'M8 2.5v11M2.5 8h11');
      plus.append(line);
      button.append(plus, el('span', '', 'Add movies or shows'));
      button.title = 'Add movies or shows';
      button.setAttribute('aria-label', button.title);
      button.onclick = openScreen;
    }
    if (button.parentElement !== at) at.prepend(button);
  }
  function check() {
    var mine = who;
    call('/Status').then(
      function (r) {
        if (mine === who) can = r;
        place();
      },
      function () {
        if (mine === who) can = null;
        place();
      },
    );
  }
  var last = 0;
  function tick() {
    try {
      var api = window.ApiClient;
      var id = api && api.getCurrentUserId && api.accessToken && api.accessToken() ? api.serverAddress() + '|' + api.getCurrentUserId() : '';
      if (id !== who) {
        who = id;
        can = null;
        if (screen) screen();
        last = Date.now();
        if (id) check();
      } else if (id && !document.hidden && Date.now() - last > 300000) {
        last = Date.now();
        check(); // access may have been given or taken away
      }
      place();
    } catch (e) {
      // never get in the way of the page itself
    }
  }

  var css = el('style');
  css.textContent =
    '.mrq-add{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;padding:0 14px 0 11px;margin:0 8px;box-sizing:border-box;border:1px solid rgba(255,255,255,.45);border-color:color-mix(in srgb,currentColor 45%,transparent);border-radius:99px;background:none;color:inherit;font-family:inherit;font-size:14px;font-weight:500;line-height:1;white-space:nowrap;cursor:pointer;flex:none;align-self:center;vertical-align:middle;transition:background .2s,border-color .2s}' +
    '.mrq-add:hover,.mrq-add:focus-visible{background:rgba(127,127,127,.25);border-color:currentColor}.mrq-add svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}' +
    '@media(max-width:900px){.mrq-add{width:34px;padding:0;margin:0 4px}.mrq-add span{display:none}}' +
    '.mrq-screen{color-scheme:dark;position:fixed;inset:0;z-index:1250;overflow-y:auto;padding:24px clamp(16px,4vw,64px) 60px;background:#101010;color:#eee;font-family:inherit;font-size:15px;box-sizing:border-box;user-select:none}' +
    '.mrq-screen *{box-sizing:border-box}.mrq-screen [hidden]{display:none!important}.mrq-screen button,.mrq-screen input{font:inherit;color:inherit}.mrq-screen button{cursor:pointer}.mrq-screen button:disabled{opacity:.45;cursor:default}' +
    '.mrq-screen :focus-visible{outline:2px solid #8ea2ff;outline-offset:2px}.mrq-box:focus{outline:0!important}' +
    '.mrq-head{display:flex;align-items:center;justify-content:space-between}.mrq-head h1{margin:0;font-size:28px}.mrq-screen h2{margin:22px 0 12px;font-size:19px}' +
    '.mrq-close{width:44px;height:44px;border:0;border-radius:50%;background:none;font-size:30px!important;line-height:1}.mrq-close:hover{background:rgba(255,255,255,.1)}' +
    '.mrq-search{width:100%;height:52px;margin-top:16px;padding:0 18px;border:1px solid rgba(255,255,255,.14);border-radius:14px;background:rgba(255,255,255,.07);font-size:17px!important;user-select:text}' +
    '.mrq-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(110px,12vw,170px),1fr));gap:22px 16px}' +
    '.mrq-card{display:block;min-width:0;padding:0;border:0;background:none;text-align:left}.mrq-card:hover .mrq-poster{box-shadow:0 0 0 2px #fff}' +
    '.mrq-poster{position:relative;aspect-ratio:2/3;display:grid;place-items:center;overflow:hidden;border-radius:12px;background:#22242e;text-align:center}.mrq-poster>span:first-child{padding:8px;opacity:.7}.mrq-poster img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
    '.mrq-state{position:absolute;left:8px;top:8px;padding:3px 9px;border-radius:99px;background:rgba(8,9,14,.85);color:#fff;font-size:12px;font-weight:600}' +
    '.mrq-name{margin-top:8px;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.mrq-sub{font-size:13px;opacity:.7}' +
    '.mrq-note{padding:24px 0;text-align:center}.mrq-note:empty{display:none}' +
    '.mrq-btn{height:38px;padding:0 18px;border:0;border-radius:99px;background:rgba(255,255,255,.14);font-weight:600!important}.mrq-go{background:#fff;color:#0a0b10!important}' +
    '.mrq-link{padding:4px 0;border:0;background:none;color:#a9b8ff!important;font-weight:600!important;text-align:left}' +
    '.mrq-back{position:fixed;inset:0;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.65)}' +
    '.mrq-box{display:flex;flex-direction:column;width:min(720px,100%);max-height:88vh;overflow:hidden;border-radius:18px;background:#1c1e27}.mrq-scroll{flex:0 1 auto;min-height:0;overflow-y:auto}' +
    '.mrq-art{position:relative;height:190px;overflow:hidden;background:#2a2d3b}.mrq-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(22px);transform:scale(1.15)}.mrq-art .mrq-wide{object-position:50% 25%;filter:none;transform:none;opacity:0;transition:opacity .3s}.mrq-art .mrq-wide.on{opacity:1}.mrq-art:after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(28,30,39,0) 30%,#1c1e27 97%)}' +
    '.mrq-top{position:relative;display:flex;align-items:flex-end;gap:22px;margin-top:-90px;padding:0 24px}.mrq-top .mrq-poster{flex:none;width:120px;box-shadow:0 8px 24px rgba(0,0,0,.6)}.mrq-title{min-width:0;padding-bottom:4px}.mrq-title h2{margin:0 0 4px;font-size:23px;line-height:1.2;overflow-wrap:anywhere}' +
    '.mrq-body{display:flex;flex-direction:column;gap:14px;padding:18px 24px 4px}.mrq-body>:empty{display:none}.mrq-body p{margin:0;line-height:1.5;opacity:.85;user-select:text;display:-webkit-box;-webkit-line-clamp:8;-webkit-box-orient:vertical;overflow:hidden}' +
    '.mrq-rates{display:flex;flex-wrap:wrap;gap:8px 20px;min-height:24px}.mrq-body>.mrq-rates:empty:not(.done){display:flex}.mrq-rate{display:flex;align-items:center;gap:7px;font-weight:600}.mrq-rate img{height:20px}.mrq-rate img[alt=IMDb]{height:15px}.mrq-rate img[alt=TMDB]{height:16px}' +
    '.mrq-chips{display:flex;flex-wrap:wrap;gap:7px}.mrq-chips span{padding:3px 10px;border-radius:7px;background:rgba(255,255,255,.11);font-size:13px;font-weight:600}' +
    '.mrq-list{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}' +
    '.mrq-seasons{display:flex;flex-direction:column;gap:4px}.mrq-season{flex:none;display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:9px;background:rgba(255,255,255,.06);cursor:pointer}.mrq-season input{width:18px;height:18px;margin:0;accent-color:#8ea2ff}.mrq-season>:last-child{margin-left:auto}.mrq-season:has(:checked){background:rgba(142,162,255,.22)}.mrq-season:has(:disabled){opacity:.55;cursor:default}' +
    '.mrq-error{color:#ff9a9a}.mrq-error:not(:empty){padding:10px 24px 0}.mrq-bar{display:flex;justify-content:flex-end;gap:10px;padding:16px 24px 20px}' +
    '.mrq-toast{position:fixed;left:50%;bottom:28px;z-index:1400;transform:translateX(-50%);max-width:90vw;padding:12px 20px;border-radius:12px;background:#2a2d3b;color:#fff;box-shadow:0 8px 30px rgba(0,0,0,.5)}' +
    '@media(max-width:600px){.mrq-back{padding:0;place-items:end stretch}.mrq-box{width:100%;max-height:92vh;border-radius:22px 22px 0 0}.mrq-art{height:160px}.mrq-top{gap:14px;padding:0 20px}.mrq-top .mrq-poster{width:92px}.mrq-title h2{font-size:20px}.mrq-body{padding:16px 20px 4px}.mrq-rates{gap:8px 14px}.mrq-bar{padding:14px 20px 20px}.mrq-bar .mrq-btn{flex:1;height:46px}}';
  document.head.append(css);
  window.addEventListener('hashchange', function () {
    if (screen) screen();
    tick();
  });
  setInterval(tick, 1000);
  tick();
})();
