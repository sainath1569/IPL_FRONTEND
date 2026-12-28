import { io } from 'socket.io-client';
import { SERVER_URL, getToken } from './api.js';
import { trackLive } from './analytics.js';

// One socket per browser tab, shared by every auction room the tab opens.
let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(SERVER_URL || undefined, {
      path: '/socket.io',
      auth: (cb) => cb({ token: getToken() }),
      transports: ['websocket', 'polling'],
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
    });
  }
  return socket;
}

/** Called on sign-in/sign-out so the socket reconnects with the new identity. */
export function resetSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

/** emit with ack, as a promise. Rejects with { code, message } on { ok:false } or timeout. */
export function emitAck(event, payload, timeoutMs = 8000) {
  const s = getSocket();
  return new Promise((resolve, reject) => {
    s.timeout(timeoutMs).emit(event, payload, (err, res) => {
      if (err) return reject({ code: 'TIMEOUT', message: 'The server did not answer in time. Check your connection.' });
      if (!res?.ok) return reject(res?.error || { code: 'FAILED', message: 'Action failed.' });
      trackLive(event, payload);
      resolve(res);
    });
  });
}
