// Post-procesa la exportación web de Expo antes de subir a Cloudflare Pages.
// - Copia IconOrigin.jpg a la raíz
// - Copia install.html (guía iOS/Android)
// - Genera _redirects (SPA)
// - Genera manifest.webmanifest (PWA instalable)
// - Inyecta meta tags iOS + splash de carga

const fs = require('fs');
const path = require('path');

const DIST = './dist';

function log(msg) {
  console.log(`[pwa-post-export] ${msg}`);
}

// 1. Copiar IconOrigin.jpg
const iconSrc = './assets/images/IconOrigin.jpg';
const iconDst = path.join(DIST, 'IconOrigin.jpg');
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, iconDst);
  log('✅ IconOrigin.jpg copiado');
} else {
  log('⚠️ IconOrigin.jpg NO encontrado en ./assets/images/');
}

// 2. Copiar install.html
const installSrc = './landing/install.html';
const installDst = path.join(DIST, 'install.html');
if (fs.existsSync(installSrc)) {
  fs.copyFileSync(installSrc, installDst);
  log('✅ install.html copiado');
} else {
  log('⚠️ install.html NO encontrado en ./landing/');
}

// 3. _redirects (SPA fallback)
fs.writeFileSync(path.join(DIST, '_redirects'), '/* /index.html 200\n');
log('✅ _redirects creado');

// 4. manifest.webmanifest para instalación PWA
const manifest = {
  name: 'ORIGIN Training Club',
  short_name: 'ORIGIN',
  description: 'App oficial de ORIGIN Training Club',
  start_url: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#050505',
  theme_color: '#050505',
  icons: [
    {
      src: '/IconOrigin.jpg',
      sizes: '512x512',
      type: 'image/jpeg',
      purpose: 'any maskable',
    },
  ],
};
fs.writeFileSync(
  path.join(DIST, 'manifest.webmanifest'),
  JSON.stringify(manifest, null, 2)
);
log('✅ manifest.webmanifest creado');

// 5. Inyectar meta tags + splash en index.html
const indexPath = path.join(DIST, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf-8');

  const injection = `
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="ORIGIN">
    <meta name="theme-color" content="#050505">
    <link rel="apple-touch-icon" href="/IconOrigin.jpg">
    <link rel="manifest" href="/manifest.webmanifest">
    <style>
      #custom-splash { position: fixed; inset: 0; background: #050505; display: flex; flex-direction: column; justify-content: center; align-items: center; z-index: 99999; font-family: -apple-system, sans-serif; }
      .splash-logo { width: 120px; height: 120px; border-radius: 50%; border: 2px solid #FFD700; animation: splash-spin 2s linear infinite; box-shadow: 0 0 30px rgba(255,215,0,0.4); }
      .splash-text { color: #FFD700; margin-top: 20px; font-size: 14px; font-weight: bold; letter-spacing: 3px; text-transform: uppercase; }
      @keyframes splash-spin { 100% { transform: rotate(360deg); } }
    </style>
    <div id="custom-splash">
      <img src="/IconOrigin.jpg" class="splash-logo" onerror="this.style.display='none'" />
      <div class="splash-text">CARGANDO EXPERIENCIA...</div>
    </div>
    <script>
      window.addEventListener('load', () => {
        setTimeout(() => {
          const sp = document.getElementById('custom-splash');
          if (sp) {
            sp.style.transition = 'opacity 0.5s ease';
            sp.style.opacity = '0';
            setTimeout(() => sp.style.display = 'none', 500);
          }
        }, 2000);
      });
    </script>
  </head>`;

  if (!html.includes('custom-splash')) {
    html = html.replace('</head>', injection);
    fs.writeFileSync(indexPath, html);
    log('✅ Splash + meta tags inyectados en index.html');
  } else {
    log('ℹ️ Splash ya estaba presente');
  }
} else {
  log('❌ index.html NO encontrado en ./dist/');
  process.exit(1);
}

log('🎉 PWA post-export completado');
