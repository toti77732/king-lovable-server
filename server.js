const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

const KEYS_FILE = path.join(__dirname, 'keys.json');
const MASTER_KEY = 'KING-LOVABLE-2024-SECRET';

const DURATION_MS = {
  'A': 60000, 'B': 300000, 'C': 900000, 'D': 1800000,
  'E': 3600000, 'F': 21600000, 'G': 43200000,
  'H': 86400000, 'I': 259200000, 'J': 604800000, 'K': 1296000000,
  'L': 2592000000, 'M': 7776000000, 'N': 15552000000, 'O': 31536000000, 'Z': 0
};

function loadKeys() {
  try { if (fs.existsSync(KEYS_FILE)) return JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8')); }
  catch(e) { console.error(e); }
  return [];
}

function saveKeys(keys) { fs.writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2)); }

function validateKeyLocal(key) {
  if (!key || key.length < 20) return false;
  const parts = key.split('-'); if (parts.length !== 5 || parts[0] !== 'KL') return false;
  const body = parts[1] + parts[2] + parts[3], checksum = parts[4];
  let hash = 0; const str = body + MASTER_KEY;
  for (let i = 0; i < str.length; i++) { hash = ((hash << 5) - hash) + str.charCodeAt(i); hash |= 0; }
  hash = Math.abs(hash);
  return checksum === hash.toString(36).toUpperCase().padStart(8, '0').slice(0, 8);
}

function getDurationMs(key) { const p = key.split('-'); return DURATION_MS[p[3]?.charAt(0)] || 0; }

// POST /validate
app.post('/validate', (req, res) => {
  const { key, ip } = req.body;
  if (!key) return res.json({ valid: false, message: 'Key não fornecida' });
  
  const cleanKey = key.trim().toUpperCase();
  if (!validateKeyLocal(cleanKey)) return res.json({ valid: false, message: 'Key inválida' });
  
  let keys = loadKeys();
  let existing = keys.find(k => k.key === cleanKey);
  const now = Date.now();
  
  if (existing) {
    // Verificar expiração
    if (existing.expiresAt && now > existing.expiresAt) {
      return res.json({ valid: false, message: 'Key expirada' });
    }
    // Verificar IP
    if (existing.ip && existing.ip !== ip) {
      return res.json({ valid: false, message: 'Key já ativada em outro computador' });
    }
    // Atualizar IP se não tinha
    if (!existing.ip) {
      existing.ip = ip;
      saveKeys(keys);
    }
    return res.json({ valid: true, message: 'Key válida', expiresAt: existing.expiresAt });
  }
  
  // Primeira ativação
  const durMs = getDurationMs(cleanKey);
  const expiresAt = durMs === 0 ? null : now + durMs;
  
  keys.push({ key: cleanKey, ip: ip, activatedAt: now, expiresAt: expiresAt });
  saveKeys(keys);
  
  return res.json({ valid: true, message: 'Key ativada', expiresAt: expiresAt });
});

// GET /status
app.get('/status', (req, res) => {
  const keys = loadKeys();
  const now = Date.now();
  res.json({
    total: keys.length,
    active: keys.filter(k => !k.expiresAt || k.expiresAt > now).length,
    expired: keys.filter(k => k.expiresAt && k.expiresAt <= now).length
  });
});

app.listen(PORT, () => console.log('🚀 Servidor rodando na porta ' + PORT));