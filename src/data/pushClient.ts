export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export async function getActivePushEndpoint(): Promise<string | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  const sub = await reg.pushManager.getSubscription();
  return sub?.endpoint ?? null;
}

async function waitForServiceWorkerReady(timeoutMs = 8000): Promise<ServiceWorkerRegistration> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Service Worker belum aktif. Muat ulang halaman lalu coba lagi.'));
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function subscribeBrowserPush(): Promise<{
  endpoint: string;
  p256dh: string;
  auth: string;
  perangkat: string;
}> {
  if (!isPushSupported()) {
    throw new Error('Browser ini tidak mendukung Web Push.');
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim();
  if (!vapidPublicKey) {
    throw new Error('Kunci VAPID publik belum dipasang di pengaturan environment.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Izin notifikasi ditolak di browser.');
  }

  const reg = await waitForServiceWorkerReady();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
    });
  }

  const json = sub.toJSON();
  const p256dh = json.keys?.p256dh ?? '';
  const auth = json.keys?.auth ?? '';
  if (!p256dh || !auth) {
    throw new Error('Kunci enkripsi browser tidak lengkap.');
  }

  return {
    endpoint: sub.endpoint,
    p256dh,
    auth,
    perangkat: navigator.userAgent.slice(0, 120)
  };
}

export async function unsubscribeBrowserPush(): Promise<string | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return endpoint;
}

export async function triggerLocalTestNotification(): Promise<{ ok: boolean; message: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, message: 'Browser tidak mendukung notifikasi.' };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      message: 'Izin notifikasi belum diaktifkan. Aktifkan lewat pengaturan situs browser.'
    };
  }

  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
  if (reg && typeof reg.showNotification === 'function') {
    await reg.showNotification('Uji Notifikasi KuMi', {
      body: 'Pengingat tugas dan jadwal kuliah siap tampil di perangkat ini.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'kumi-test'
    });
    return { ok: true, message: 'Notifikasi uji dikirim lewat Service Worker.' };
  }

  new Notification('Uji Notifikasi KuMi', {
    body: 'Pengingat tugas dan jadwal kuliah siap tampil di perangkat ini.'
  });
  return { ok: true, message: 'Notifikasi uji tampil di layar.' };
}
