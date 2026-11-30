// Quick self-test of your setup. Usage: npm run check  (server must be running)
const base = `http://localhost:${process.env.PORT || 4000}`;
try {
  const h = await (await fetch(base + '/api/health')).json();
  console.log(h.ok ? '✔ Server and database are connected.' : `✖ Database problem: ${h.hint}`);
  const c = await (await fetch(base + '/config.js')).text();
  console.log(/service/i.test(c) ? '✖ Secret key leaked to browser config!' : '✔ Browser config contains no secret keys.');
} catch { console.log('✖ Server is not running. Start it with: npm start'); }
