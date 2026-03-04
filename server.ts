import express from 'express';
import { createServer as createViteServer } from 'vite';
import pkg from 'pg';
const { Pool } = pkg;
import { GoogleGenAI, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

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
    const result = await pool.query("SELECT key, value FROM settings WHERE key IN ('window_start', 'window_end')");
    const settings = result.rows.reduce((acc, row) => ({ ...acc, [row.key]: row.value }), {});
    res.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

app.put('/api/settings/window', requireAdmin, async (req, res) => {
  const { window_start, window_end } = req.body;
  try {
    await pool.query("UPDATE settings SET value = $1 WHERE key = 'window_start'", [window_start]);
    await pool.query("UPDATE settings SET value = $1 WHERE key = 'window_end'", [window_end]);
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
    res.json({ id: result.rows[0].id, status: 'Entrevista Marcada' });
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
  try {
    await pool.query('DELETE FROM interviews WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting interview:', error);
    res.status(500).json({ error: 'Failed to delete interview' });
  }
});

app.post('/api/interviews/:id/analyze', requireAdmin, async (req, res) => {
  const { id } = req.params;
  
  try {
    const result = await pool.query('SELECT transcript FROM interviews WHERE id = $1', [id]);
    const interview = result.rows[0];
    
    if (!interview || !interview.transcript) {
      return res.status(400).json({ error: 'Transcript not found for this interview' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured' });
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
      Analise a seguinte transcrição de uma entrevista com um estudante do programa PhD4Moz.
      Extraia e resuma as seguintes informações de forma clara e concisa:
      1. Ganhos referidos pelo aluno (O que o aluno sente que ganhou com o programa).
      2. Principais dificuldades atuais (Quais os desafios que o aluno está a enfrentar).
      3. Sugestões para o futuro (O que o aluno sugere para melhorar o programa ou a sua experiência).

      Transcrição:
      ${interview.transcript}
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            gains: {
              type: Type.STRING,
              description: 'Resumo dos ganhos referidos pelo aluno.'
            },
            difficulties: {
              type: Type.STRING,
              description: 'Resumo das principais dificuldades atuais.'
            },
            suggestions: {
              type: Type.STRING,
              description: 'Resumo das sugestões para o futuro.'
            }
          },
          required: ['gains', 'difficulties', 'suggestions']
        }
      }
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error('No response from Gemini');
    }

    const analysis = JSON.parse(resultText);

    await pool.query(`
      UPDATE interviews 
      SET gains = $1, difficulties = $2, suggestions = $3, status = 'Analisada'
      WHERE id = $4
    `, [analysis.gains, analysis.difficulties, analysis.suggestions, id]);

    res.json({ success: true, analysis });
  } catch (error) {
    console.error('Error analyzing transcript:', error);
    res.status(500).json({ error: 'Failed to analyze transcript' });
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
