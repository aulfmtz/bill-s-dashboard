const openChatClients = new Set();

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  const clientId = event.source && event.source.id;
  if (!clientId || !event.data) return;
  if (event.data.type === "BG_CHAT_STATE") {
    if (event.data.open) {
      openChatClients.add(clientId);
    } else {
      openChatClients.delete(clientId);
    }
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {
    title: "Life Update · Billionaire Girls",
    body: "Ada pesan baru di Life Update",
    url: "/?chat=open",
    icon: "/apple-icon",
    badge: "/apple-icon",
  };

  try {
    const data = event.data.json();
    payload = { ...payload, ...data };
  } catch {
    payload.body = event.data.text();
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // Jika user sedang aktif melihat room chat Life Update, jangan tampilkan pop-up notif
        const isViewingChatRoom = clientList.some(
          (c) =>
            c.visibilityState === "visible" && openChatClients.has(c.id)
        );
        if (isViewingChatRoom) {
          return;
        }

        return self.registration.showNotification(payload.title, {
          body: payload.body,
          icon: payload.icon || "/apple-icon",
          badge: payload.badge || "/apple-icon",
          tag: "bg-life-update",
          renotify: true,
          data: { url: payload.url || "/?chat=open" },
        });
      })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/?chat=open";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            client.focus();
            client.postMessage({ type: "BG_OPEN_CHAT" });
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
