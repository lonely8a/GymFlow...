'use strict';
// Arranque local: npm run dev  (en Vercel se usa api/index.js)
const app = require('./app');
const { port } = require('./config');
app.listen(port, () => console.log(`GymFlow API en http://localhost:${port}`));
