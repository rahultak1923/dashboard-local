self.addEventListener("fetch", (event) => {
  const req = event.request;

  // Sirf same-origin GET requests handle karein; API / POST / PUT / DELETE ko touch na karein
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  );
});


// self.addEventListener("fetch", (event) => {
//   const url = event.request.url;

//   // 1. Kisi bhi external URL (Google Apps Script, Google Drive, Render API) ya non-GET (POST/PUT/DELETE) request ko bypass karein
//   if (
//     !url.startsWith(self.location.origin) ||
//     event.request.method !== "GET" ||
//     url.includes("/api") ||
//     url.includes(":5000")
//   ) {
//     return;
//   }

//   // 2. Sirf same-origin static files ke liye caching logic
//   event.respondWith(
//     caches.match(event.request).then((response) => {
//       return response || fetch(event.request);
//     })
//   );
// });