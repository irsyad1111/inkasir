import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  delay as baileysDelay,
  Browsers,
  fetchLatestBaileysVersion
} from '@whiskeysockets/baileys';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pino from 'pino';
import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';

dotenv.config();

// Initialize logging file paths
const logFile = path.join(process.cwd(), 'inwhatsapp.log');

// Auto-rotate logs on startup if larger than 10MB
try {
  if (fs.existsSync(logFile) && fs.statSync(logFile).size > 10 * 1024 * 1024) {
    fs.writeFileSync(logFile, `[${new Date().toISOString()}] [INFO] Logs rotated (exceeded 10MB)\n`);
  }
} catch (e) {}

// Global console overrides to capture Node.js output to inwhatsapp.log
const originalLog = console.log;
const originalError = console.error;

console.log = (...args) => {
  originalLog(...args);
  const timestamp = new Date().toISOString();
  const msg = args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
  fs.appendFileSync(logFile, `[${timestamp}] [INFO] ${msg}\n`);
};

console.error = (...args) => {
  originalError(...args);
  const timestamp = new Date().toISOString();
  const msg = args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
  fs.appendFileSync(logFile, `[${timestamp}] [ERROR] ${msg}\n`);
};

const app = express();
const PORT = process.env.PORT || 5001;
const API_KEY = process.env.API_KEY || 'inwhatsapp_secret';

app.use(cors());
app.use(express.json());

// Message History storage & JSON persistence
const historyFile = path.join(process.cwd(), 'message_history.json');
let messageHistory = [];
try {
  if (fs.existsSync(historyFile)) {
    messageHistory = JSON.parse(fs.readFileSync(historyFile, 'utf8'));
  }
} catch (e) {
  console.error('Error loading message history:', e.message);
}

function saveMessageHistory(sessionId, entry) {
  entry.sessionId = sessionId;
  messageHistory.unshift(entry);
  // Cap at 2000 messages
  if (messageHistory.length > 2000) {
    messageHistory = messageHistory.slice(0, 2000);
  }
  try {
    fs.writeFileSync(historyFile, JSON.stringify(messageHistory, null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving message history:', e.message);
  }
}

// Map of multi-sessions: sessions[sessionId] = { sock, qrCodeData, connectionStatus, queue, isProcessingQueue }
const sessions = {};

const getSessionId = (req) => {
  return req.query.sessionId || req.body.sessionId || 'superadmin';
};

// Middleware for authentication
function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const apiKeyQuery = req.query.apiKey || '';
  
  let key = authHeader;
  if (authHeader.startsWith('Bearer ')) {
    key = authHeader.substring(7);
  } else if (authHeader.startsWith('bearer ')) {
    key = authHeader.substring(7);
  } else if (!authHeader && apiKeyQuery) {
    key = apiKeyQuery;
  }

  if (key === API_KEY) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized: Invalid or missing API Key' });
}

// Middleware for dashboard authentication
function authenticateDashboard(req, res, next) {
  const authHeader = req.headers['authorization'] || '';
  const apiKeyQuery = req.query.apiKey || '';
  
  let key = authHeader;
  if (authHeader.startsWith('Bearer ')) {
    key = authHeader.substring(7);
  } else if (authHeader.startsWith('bearer ')) {
    key = authHeader.substring(7);
  } else if (!authHeader && apiKeyQuery) {
    key = apiKeyQuery;
  }

  const expectedPassword = process.env.DASHBOARD_PASSWORD || 'admin';
  if (key === expectedPassword || key === API_KEY) {
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized: Invalid dashboard session' });
}

// Function to initialize WhatsApp Connection per Session
async function connectToWhatsApp(sessionId) {
  if (!sessionId) return;
  
  // If session is already connected or connecting, do not re-run
  if (sessions[sessionId]) {
    if (sessions[sessionId].connectionStatus === 'connected' || sessions[sessionId].connectionStatus === 'connecting') {
      return;
    }
  }

  console.log(`[Session: ${sessionId}] Initializing connection...`);

  sessions[sessionId] = sessions[sessionId] || {
    sock: null,
    qrCodeData: '',
    connectionStatus: 'connecting',
    queue: [],
    isProcessingQueue: false
  };

  sessions[sessionId].connectionStatus = 'connecting';

  const sessionDir = `./auth_info_baileys/session_${sessionId}`;
  if (!fs.existsSync(sessionDir)) {
    fs.mkdirSync(sessionDir, { recursive: true });
  }

  try {
    const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
    const { version, isLatest } = await fetchLatestBaileysVersion();
    console.log(`[Session: ${sessionId}] Using WA v${version.join('.')}, isLatest: ${isLatest}`);

    const makeSocket = typeof makeWASocket === 'function' ? makeWASocket : (makeWASocket.default || makeWASocket);
    const sock = makeSocket({
      version,
      auth: state,
      printQRInTerminal: false,
      logger: pino({ level: 'silent' }),
      browser: Browsers.macOS('Chrome')
    });

    sessions[sessionId].sock = sock;

    sock.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect, qr } = update;
      
      if (qr) {
        sessions[sessionId].qrCodeData = qr;
      }

      if (connection === 'close') {
        const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
        console.log(`[Session: ${sessionId}] Connection closed. Reconnecting: ${shouldReconnect}`);
        sessions[sessionId].qrCodeData = '';
        sessions[sessionId].connectionStatus = 'disconnected';
        
        if (shouldReconnect) {
          connectToWhatsApp(sessionId);
        } else {
          // Logged out
          console.log(`[Session: ${sessionId}] Logged out. Cleaning up session files.`);
          delete sessions[sessionId];
          try {
            fs.rmSync(sessionDir, { recursive: true, force: true });
          } catch (e) {}
        }
      } else if (connection === 'open') {
        console.log(`[Session: ${sessionId}] WhatsApp connection opened successfully!`);
        sessions[sessionId].qrCodeData = '';
        sessions[sessionId].connectionStatus = 'connected';
      }
    });

    sock.ev.on('creds.update', saveCreds);

  } catch (err) {
    console.error(`[Session: ${sessionId}] Connection initialization failed:`, err.message);
    sessions[sessionId].connectionStatus = 'disconnected';
  }
}

// Helper to normalize phone number to JID format
function formatJid(number) {
  let formatted = number.replace(/\D/g, '');
  if (formatted.startsWith('0')) {
    formatted = '62' + formatted.substring(1);
  } else if (!formatted.startsWith('62')) {
    formatted = '62' + formatted;
  }
  return `${formatted}@s.whatsapp.net`;
}

// Emulate human typing and send message
async function sendWhatsAppMessage(sessionId, { number, message, imageUrl, customDelay }) {
  const session = sessions[sessionId];
  if (!session || session.connectionStatus !== 'connected' || !session.sock) {
    throw new Error('WhatsApp is not connected.');
  }

  const jid = formatJid(number);
  const baseDelay = parseInt(customDelay || process.env.DEFAULT_DELAY_SEC || '5') * 1000;
  
  // 1. Simulate human random delay before doing anything (1 - 3 seconds)
  const preDelay = Math.floor(Math.random() * 2000) + 1000;
  await baileysDelay(preDelay);

  // 2. Simulate human presence: "composing" (typing...)
  console.log(`[Queue:${sessionId}] Simulating typing status for ${number}...`);
  try {
    await session.sock.sendPresenceUpdate('composing', jid);
  } catch (e) {}
  
  // Typing duration: 2 - 4 seconds depending on length
  const typingDuration = Math.min(4000, Math.max(2000, message.length * 15));
  await baileysDelay(typingDuration);
  
  // Turn off typing presence
  try {
    await session.sock.sendPresenceUpdate('paused', jid);
  } catch (e) {}

  // 3. Additional safety delay between typing and dispatch (1 - 2 seconds)
  const safetyDelay = Math.floor(Math.random() * 1000) + 500;
  await baileysDelay(safetyDelay);

  // 4. Send the message
  console.log(`[Queue:${sessionId}] Sending message to ${number}...`);
  try {
    if (imageUrl) {
      await session.sock.sendMessage(jid, {
        image: { url: imageUrl },
        caption: message
      });
    } else {
      await session.sock.sendMessage(jid, { text: message });
    }
    
    // Save success history
    saveMessageHistory(sessionId, {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
      number,
      message,
      imageUrl,
      status: 'success',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    // Save failed history
    saveMessageHistory(sessionId, {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
      number,
      message,
      imageUrl,
      status: 'failed',
      error: err.message,
      timestamp: new Date().toISOString()
    });
    throw err;
  }
  
  // 5. Post-send delay between messages to mimic reading/resting
  const randomPostDelay = Math.floor(Math.random() * 4000) + 2000; // random 2 - 6 seconds
  const totalSleep = baseDelay + randomPostDelay;
  console.log(`[Queue:${sessionId}] Message sent. Sleeping for ${totalSleep / 1000}s to mimic human pause.`);
  await baileysDelay(totalSleep);
}

// Queue processor
async function processQueue(sessionId) {
  const session = sessions[sessionId];
  if (!session || session.isProcessingQueue) return;
  session.isProcessingQueue = true;

  while (session.queue.length > 0) {
    const job = session.queue[0];
    try {
      await sendWhatsAppMessage(sessionId, job);
      session.queue.shift(); // Remove from queue only after successful dispatch
    } catch (error) {
      console.error(`[Queue:${sessionId}] Error sending to ${job.number}:`, error.message);
      await baileysDelay(5000);
      session.queue.shift();
    }
  }

  session.isProcessingQueue = false;
}

// Enqueue route
app.post('/api/send', authenticate, (req, res) => {
  const { number, message, url, delay: customDelay } = req.body;
  const sessionId = getSessionId(req);

  if (!number || !message) {
    return res.status(400).json({ error: 'Missing number or message parameters' });
  }

  let session = sessions[sessionId];
  if (!session) {
    // Auto initialize session if saved credentials exist
    const sessionDir = `./auth_info_baileys/session_${sessionId}`;
    if (fs.existsSync(sessionDir)) {
      connectToWhatsApp(sessionId);
    }
    return res.status(503).json({ error: 'Service Unavailable: Session is connecting, please retry' });
  }

  if (session.connectionStatus !== 'connected') {
    return res.status(503).json({ error: 'Service Unavailable: WhatsApp is not connected for this session' });
  }

  // Push to queue
  session.queue.push({ number, message, imageUrl: url, customDelay });
  
  // Start queue processing asynchronously
  processQueue(sessionId);

  return res.json({ 
    success: true, 
    message: `Message added to session ${sessionId} humanized queue.`,
    queue_length: session.queue.length
  });
});

// Status check route
app.get('/status', async (req, res) => {
  const sessionId = getSessionId(req);
  const init = req.query.init === 'true';
  let session = sessions[sessionId];

  if (!session) {
    const sessionDir = `./auth_info_baileys/session_${sessionId}`;
    if (fs.existsSync(sessionDir) || init) {
      connectToWhatsApp(sessionId);
      return res.json({
        status: 'connecting',
        queue_length: 0,
        qr_available: false,
        qr_image: null,
        server_active: true
      });
    }
    return res.json({
      status: 'disconnected',
      queue_length: 0,
      qr_available: false,
      qr_image: null,
      server_active: true
    });
  }

  let qrImage = null;
  if (session.qrCodeData) {
    try {
      qrImage = await QRCode.toDataURL(session.qrCodeData);
    } catch (e) {
      console.error('Error generating QR base64:', e);
    }
  }

  return res.json({
    status: session.connectionStatus,
    queue_length: session.queue.length,
    qr_available: !!session.qrCodeData,
    qr_image: qrImage,
    server_active: true
  });
});

// HTML QR Code view for onboarding/scan
app.get('/qr', async (req, res) => {
  const sessionId = getSessionId(req);
  const isEmbed = req.query.embed === 'true';

  let session = sessions[sessionId];
  if (!session) {
    connectToWhatsApp(sessionId);
    await baileysDelay(1000);
    session = sessions[sessionId];
  }

  if (session && session.connectionStatus === 'connected') {
    if (isEmbed) {
      return res.send(`
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <style>
              body { margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; background: transparent; height: 100vh; overflow: hidden; font-family: Arial, sans-serif; }
              .card { text-align: center; color: #10B981; font-weight: bold; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="card">
              <div style="font-size: 40px; margin-bottom: 4px;">✓</div>
              <div>Terhubung</div>
            </div>
          </body>
        </html>
      `);
    }
    return res.send(`
      <html>
        <head><title>InWhatsApp Status</title><meta name="viewport" content="width=device-width, initial-scale=1"></head>
        <body style="font-family: Arial, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background-color: #f3f4f6; margin: 0;">
          <div style="background-color: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); text-align: center;">
            <div style="color: #10B981; font-size: 48px; margin-bottom: 10px;">✓</div>
            <h2 style="color: #111827; margin-top: 0;">InWhatsApp Terhubung</h2>
            <p style="color: #4B5563;">Gateway WhatsApp siap digunakan (Session: ${sessionId}).</p>
          </div>
        </body>
      </html>
    `);
  }

  const qrData = session ? session.qrCodeData : '';

  if (!qrData) {
    if (isEmbed) {
      return res.send(`
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <meta http-equiv="refresh" content="3">
            <style>
              body { margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; background: transparent; height: 100vh; overflow: hidden; font-family: Arial, sans-serif; color: #6B7280; font-size: 13px; }
            </style>
          </head>
          <body>
            <div>Memuat QR Code (Session: ${sessionId})...</div>
          </body>
        </html>
      `);
    }
    return res.send(`
      <html>
        <head><title>InWhatsApp Loading</title><meta http-equiv="refresh" content="3"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
        <body style="font-family: Arial, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background-color: #f3f4f6; margin: 0;">
          <div style="background-color: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); text-align: center;">
            <h3 style="color: #374151;">Menunggu QR Code dari WhatsApp Server (Session: ${sessionId})...</h3>
            <p style="color: #6B7280;">Halaman akan memuat ulang otomatis.</p>
          </div>
        </body>
      </html>
    `);
  }

  try {
    const qrImage = await QRCode.toDataURL(qrData);
    if (isEmbed) {
      return res.send(`
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <meta http-equiv="refresh" content="10">
            <style>
              body { margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; background: #ffffff; height: 100vh; overflow: hidden; }
              img { max-width: 95%; max-height: 95%; object-fit: contain; display: block; }
            </style>
          </head>
          <body>
            <img src="${qrImage}" />
          </body>
        </html>
      `);
    }
    return res.send(`
      <html>
        <head>
          <title>InWhatsApp Scan QR</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <meta http-equiv="refresh" content="10">
        </head>
        <body style="font-family: Arial, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; background-color: #f3f4f6; margin: 0; padding: 20px; box-sizing: border-box;">
          <div style="background-color: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); text-align: center; max-width: 400px; width: 100%;">
            <h2 style="color: #111827; margin-top: 0; margin-bottom: 10px;">Hubungkan InWhatsApp</h2>
            <p style="color: #4B5563; font-size: 14px; margin-bottom: 24px;">Sesi: <strong>${sessionId}</strong><br/>Buka WhatsApp di ponsel Anda, ketuk Menu/Setelan > Perangkat Tertaut, lalu pindai kode QR di bawah ini.</p>
            <div style="background-color: #f9fafb; padding: 15px; border-radius: 8px; display: inline-block; border: 1px solid #e5e7eb;">
              <img src="${qrImage}" style="width: 250px; height: 250px; display: block;" />
            </div>
            <p style="color: #9CA3AF; font-size: 11px; margin-top: 15px;">Kode QR akan diperbarui otomatis setiap 10 detik.</p>
          </div>
        </body>
      </html>
    `);
  } catch (err) {
    return res.status(500).send('Gagal membuat gambar QR Code.');
  }
});

// Logout/disconnect route
app.post('/api/logout', authenticateDashboard, async (req, res) => {
  const sessionId = getSessionId(req);
  try {
    const sessionDir = `./auth_info_baileys/session_${sessionId}`;
    const session = sessions[sessionId];
    if (session) {
      if (session.sock) {
        try {
          await session.sock.logout();
          session.sock.end();
        } catch (e) {}
      }
      delete sessions[sessionId];
    }
    
    // Clear session directory
    if (fs.existsSync(sessionDir)) {
      fs.rmSync(sessionDir, { recursive: true, force: true });
    }
    
    return res.json({ success: true, message: `Berhasil keluar dan menghapus sesi ${sessionId}.` });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// Web Panel Dashboard route
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(process.cwd(), 'dashboard.html'));
});

// Dashboard Auth API
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  const expectedPassword = process.env.DASHBOARD_PASSWORD || 'admin';
  if (password === expectedPassword) {
    return res.json({ success: true, token: password });
  }
  return res.status(401).json({ error: 'Password salah!' });
});

// Web Panel API - Get connected account details
app.get('/api/connected-info', authenticateDashboard, (req, res) => {
  const sessionId = getSessionId(req);
  const session = sessions[sessionId];
  if (session && session.connectionStatus === 'connected' && session.sock && session.sock.user) {
    return res.json({
      connected: true,
      user: {
        id: session.sock.user.id.split(':')[0].split('@')[0], // Clean phone number format
        name: session.sock.user.name || 'WhatsApp Device',
      }
    });
  }
  return res.json({ connected: false });
});

// Web Panel API - Get message sent history
app.get('/api/history', authenticateDashboard, (req, res) => {
  const sessionId = getSessionId(req);
  const filtered = messageHistory.filter(h => h.sessionId === sessionId);
  return res.json({ history: filtered });
});

// Web Panel API - Get Node logs (last 100 lines)
app.get('/api/logs', authenticateDashboard, (req, res) => {
  const sessionId = getSessionId(req);
  try {
    if (!fs.existsSync(logFile)) {
      return res.json({ logs: [] });
    }
    const content = fs.readFileSync(logFile, 'utf8');
    const lines = content.split('\n').filter(line => line.trim() !== '');
    // Filter logs for this specific session, or include overall server messages
    const sessionLines = lines.filter(line => line.includes(`[Session: ${sessionId}]`) || line.includes(`[Queue:${sessionId}]`) || line.includes('InWhatsApp Service running'));
    const lastLines = sessionLines.slice(-100);
    return res.json({ logs: lastLines });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

// Web Panel API - Get all active sessions
app.get('/api/sessions', authenticateDashboard, (req, res) => {
  const result = [];
  for (const [id, session] of Object.entries(sessions)) {
    result.push({
      sessionId: id,
      status: session.connectionStatus,
      queue_length: session.queue.length,
      connectedNumber: session.sock && session.sock.user ? session.sock.user.id.split(':')[0].split('@')[0] : null,
      connectedName: session.sock && session.sock.user ? session.sock.user.name || 'WhatsApp Device' : null
    });
  }
  return res.json({ sessions: result });
});

// Start WhatsApp service for all saved sessions on startup
const sessionParentDir = './auth_info_baileys';
if (fs.existsSync(sessionParentDir)) {
  try {
    const files = fs.readdirSync(sessionParentDir);
    for (const file of files) {
      if (file.startsWith('session_')) {
        const sessionId = file.substring(8);
        connectToWhatsApp(sessionId);
      }
    }
  } catch (e) {
    console.error('Error auto-loading existing sessions:', e.message);
  }
}

// Always auto-connect the default superadmin session
connectToWhatsApp('superadmin');

// Start Express server
app.listen(PORT, () => {
  console.log(`InWhatsApp Service running on port ${PORT}`);
});
