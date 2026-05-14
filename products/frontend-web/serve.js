import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 5000;
const API_TARGET = process.env.API_TARGET || 'http://localhost:4000';

app.use('/api', createProxyMiddleware({ target: API_TARGET, changeOrigin: true }));
app.use(express.static(join(__dirname, 'dist')));
app.get('/{*path}', (_req, res) => res.sendFile(join(__dirname, 'dist', 'index.html')));

app.listen(PORT, '0.0.0.0', () =>
  console.log(`Serving on http://localhost:${PORT}  (API → ${API_TARGET})`),
);
