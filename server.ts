import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import pkg from 'pg';
const { Pool } = pkg;
import { Resend } from 'resend';
import { google } from 'googleapis';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  `${process.env.APP_URL}/api/auth/google/callback`
);

app.use(express.json());

// Initialize PostgreSQL Database
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://postgres.eariupjgyxxnmkolhiqd:phd4moz-2026@aws-1-eu-west-1.pooler.supabase.com:5432/postgres",
  ssl: { rejectUnauthorized: false }
});

// Create tables if not exists
const initDb = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS interviews (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        scheduled_at TIMESTAMP NOT NULL,
        topic TEXT,
        status VARCHAR(50) DEFAULT 'Entrevista Marcada',
        transcript TEXT,
        gains TEXT,
        difficulties TEXT,
        suggestions TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS settings (
        key VARCHAR(50) PRIMARY KEY,
        value TEXT
      );
      
      INSERT INTO settings (key, value) VALUES ('window_start', '2026-03-05') ON CONFLICT DO NOTHING;
      INSERT INTO settings (key, value) VALUES ('window_end', '2026-03-12') ON CONFLICT DO NOTHING;
      INSERT INTO settings (key, value) VALUES ('meet_link', 'https://meet.google.com/tkc-tdfn-vyg') ON CONFLICT DO NOTHING;
    `);
    console.log('Database initialized successfully');
  } catch (err) {
    console.error('Failed to initialize database:', err);
  }
};

initDb();

// API Routes
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'phd4moz-admin';

app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    res.json({ token: 'admin-token-valid' });
  } else {
    res.status(401).json({ error: 'Senha incorreta' });
  }
});

const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader === 'Bearer admin-token-valid') {
    next();
  } else {
    res.status(401).json({ error: 'Não autorizado' });
  }
};

// Settings Endpoints
app.get('/api/settings/window', async (req, res) => {
  try {
    const result = await pool.query("SELECT key, value FROM settings WHERE key IN ('window_start', 'window_end', 'meet_link')");
    const settings = result.rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
    
    // Check if Google Calendar is connected
    const googleTokens = await pool.query("SELECT value FROM settings WHERE key = 'google_access_token'");
    settings.google_connected = !!googleTokens.rows[0]?.value;
    
    res.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// Google OAuth Endpoints
app.get('/api/auth/google/url', requireAdmin, (req, res) => {
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/calendar.events'],
    prompt: 'consent'
  });
  res.json({ url });
});

app.get('/api/auth/google/callback', async (req, res) => {
  const { code } = req.query;
  try {
    const { tokens } = await oauth2Client.getToken(code as string);
    
    // Store tokens in database
    await pool.query("INSERT INTO settings (key, value) VALUES ('google_access_token', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [tokens.access_token]);
    if (tokens.refresh_token) {
      await pool.query("INSERT INTO settings (key, value) VALUES ('google_refresh_token', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [tokens.refresh_token]);
    }
    if (tokens.expiry_date) {
      await pool.query("INSERT INTO settings (key, value) VALUES ('google_expiry_date', $1) ON CONFLICT (key) DO UPDATE SET value = $1", [tokens.expiry_date.toString()]);
    }

    res.send(`
      <html>
        <body style="font-family: sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; background: #f5f5f4;">
          <div style="text-align: center; background: white; padding: 2rem; border-radius: 1rem; shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
            <h2 style="color: #059669;">Google Calendar Conectado!</h2>
            <p>Esta janela fechará automaticamente.</p>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS' }, '*');
                window.close();
              }
            </script>
          </div>
        </body>
      </html>
    `);
  } catch (error) {
    console.error('Error in Google callback:', error);
    res.status(500).send('Erro na autenticação com o Google.');
  }
});

app.put('/api/settings/window', requireAdmin, async (req, res) => {
  const { window_start, window_end, meet_link } = req.body;
  try {
    await pool.query("UPDATE settings SET value = $1 WHERE key = 'window_start'", [window_start]);
    await pool.query("UPDATE settings SET value = $1 WHERE key = 'window_end'", [window_end]);
    if (meet_link !== undefined) {
      await pool.query("UPDATE settings SET value = $1 WHERE key = 'meet_link'", [meet_link]);
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

app.post('/api/interviews', async (req, res) => {
  const { name, email, scheduled_at, topic } = req.body;
  if (!name || !email || !scheduled_at) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO interviews (name, email, scheduled_at, topic) VALUES ($1, $2, $3, $4) RETURNING id',
      [name, email, scheduled_at, topic || null]
    );
    const interviewId = result.rows[0].id;

    // Create Google Calendar Event if connected
    try {
      const tokenResult = await pool.query("SELECT key, value FROM settings WHERE key IN ('google_access_token', 'google_refresh_token', 'google_expiry_date')");
      const tokens = tokenResult.rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
      
      if (tokens.google_access_token) {
        const auth = new google.auth.OAuth2(
          process.env.GOOGLE_CLIENT_ID,
          process.env.GOOGLE_CLIENT_SECRET
        );
        auth.setCredentials({
          access_token: tokens.google_access_token,
          refresh_token: tokens.google_refresh_token,
          expiry_date: tokens.google_expiry_date ? parseInt(tokens.google_expiry_date) : undefined
        });

        const calendar = google.calendar({ version: 'v3', auth });
        const startTime = new Date(scheduled_at);
        const endTime = new Date(startTime.getTime() + 30 * 60 * 1000); // 30 min duration

        await calendar.events.insert({
          calendarId: 'primary',
          requestBody: {
            summary: `Entrevista PhD4Moz: ${name}`,
            description: `Tópico: ${topic || 'Não especificado'}\nEstudante: ${name} (${email})`,
            start: { dateTime: startTime.toISOString() },
            end: { dateTime: endTime.toISOString() },
            attendees: [{ email }],
            reminders: { useDefault: true }
          }
        });
        console.log('Google Calendar event created');
      }
    } catch (calError) {
      console.error('Error creating Google Calendar event:', calError);
    }

    // Send email notification if Resend is configured
    if (resend) {
      try {
        const resultSettings = await pool.query("SELECT value FROM settings WHERE key = 'meet_link'");
        const meetLink = resultSettings.rows[0]?.value || '';
        
        const dateFormatted = new Date(scheduled_at).toLocaleString('pt-PT', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });

        await resend.emails.send({
          from: 'PhD4Moz <onboarding@resend.dev>',
          to: [email],
          subject: 'Confirmação de Agendamento - PhD4Moz',
          html: `
            <div style="font-family: sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 12px; padding: 24px;">
              <h2 style="color: #047857;">Olá, ${name}!</h2>
              <p>A sua entrevista de acompanhamento do programa <strong>PhD4Moz</strong> foi agendada com sucesso.</p>
              
              <div style="background-color: #f9fafb; padding: 16px; border-radius: 8px; margin: 20px 0;">
                <p style="margin: 0;"><strong>Data e Hora:</strong> ${dateFormatted}</p>
                <p style="margin: 8px 0 0 0;"><strong>Link da Reunião (Google Meet):</strong> <a href="${meetLink}" style="color: #059669;">${meetLink}</a></p>
              </div>
              
              <p>Por favor, guarde este link e compareça na hora marcada. Se precisar de alterar o agendamento, entre em contacto connosco.</p>
              
              <hr style="border: 0; border-top: 1px solid #eee; margin: 24px 0;" />
              <p style="font-size: 12px; color: #666;">Este é um e-mail automático do sistema de agendamento PhD4Moz.</p>
            </div>
          `
        });
        console.log('Email sent successfully to', email);
      } catch (emailError) {
        console.error('Error sending email:', emailError);
      }
    }

    res.json({ id: interviewId, status: 'Entrevista Marcada' });
  } catch (error) {
    console.error('Error creating interview:', error);
    res.status(500).json({ error: 'Failed to create interview' });
  }
});

app.get('/api/interviews', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM interviews ORDER BY scheduled_at DESC');
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching interviews:', error);
    res.status(500).json({ error: 'Failed to fetch interviews' });
  }
});

app.get('/api/interviews/:id', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM interviews WHERE id = $1', [req.params.id]);
    const interview = result.rows[0];
    if (!interview) {
      return res.status(404).json({ error: 'Interview not found' });
    }
    res.json(interview);
  } catch (error) {
    console.error('Error fetching interview:', error);
    res.status(500).json({ error: 'Failed to fetch interview' });
  }
});

app.put('/api/interviews/:id', requireAdmin, async (req, res) => {
  const { name, email, scheduled_at, topic, status, transcript, gains, difficulties, suggestions } = req.body;
  try {
    await pool.query(`
      UPDATE interviews 
      SET name = COALESCE($1, name),
          email = COALESCE($2, email),
          scheduled_at = COALESCE($3, scheduled_at),
          topic = COALESCE($4, topic),
          status = COALESCE($5, status),
          transcript = COALESCE($6, transcript),
          gains = COALESCE($7, gains),
          difficulties = COALESCE($8, difficulties),
          suggestions = COALESCE($9, suggestions)
      WHERE id = $10
    `, [name, email, scheduled_at, topic, status, transcript, gains, difficulties, suggestions, req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating interview:', error);
    res.status(500).json({ error: 'Failed to update interview' });
  }
});

app.delete('/api/interviews/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  console.log(`Attempting to delete interview with ID: ${id}`);
  try {
    const result = await pool.query('DELETE FROM interviews WHERE id = $1', [id]);
    console.log(`Delete result:`, result.rowCount);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Interview not found' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting interview:', error);
    res.status(500).json({ error: 'Failed to delete interview' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
