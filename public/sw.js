// Only shows notifications. It never touches or caches page requests.
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // Browsers want every push to show something, so fall back to the defaults.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || "AlgoBlocks", {
      body: message.body || "There's something new.",
      icon: "/icon-192.png",
      data: { url: message.url || "/news" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin);
  event.waitUntil(self.clients.openWindow(url.origin === self.location.origin || url.protocol === "https:" ? url.href : "/news"));
});
