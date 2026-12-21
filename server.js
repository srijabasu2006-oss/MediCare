/**
 * MediCare Server Entrypoint
 * Launches Next.js server when executed via `npm run server`.
 */
const http = require('http');
const next = require('next');

const dev = process.env.NODE_ENV !== 'production';
const port = parseInt(process.env.PORT || '3000', 10);
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  http
    .createServer((req, res) => {
      handle(req, res);
    })
    .listen(port, () => {
      console.log(`MediCare server ready on http://localhost:${port}`);
    });
});
