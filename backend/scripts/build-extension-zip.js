const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

const ROOT_DIR = path.resolve(__dirname, '../..');
const EXT_DIR = path.join(ROOT_DIR, 'chrome-extension');
const OUT_FRONTEND = path.join(ROOT_DIR, 'frontend', 'public', 'downloads', 'loomlead-wa-extension.zip');
const OUT_BACKEND = path.join(ROOT_DIR, 'backend', 'uploads', 'loomlead-wa-extension.zip');

const EXTENSION_FILES = [
  'manifest.json',
  'popup.html',
  'popup.css',
  'popup.js',
  'background.js',
  'wa_sender.js',
  'README.md'
];

function createZip(destPath) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const output = fs.createWriteStream(destPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => resolve({ path: destPath, size: archive.pointer() }));
    archive.on('error', reject);
    archive.pipe(output);

    for (const file of EXTENSION_FILES) {
      const fullPath = path.join(EXT_DIR, file);
      if (fs.existsSync(fullPath)) {
        archive.file(fullPath, { name: file });
      }
    }

    const iconsDir = path.join(EXT_DIR, 'icons');
    if (fs.existsSync(iconsDir)) {
      archive.directory(iconsDir, 'icons');
    }

    const assetsDir = path.join(EXT_DIR, 'assets');
    if (fs.existsSync(assetsDir)) {
      archive.directory(assetsDir, 'assets');
    }

    archive.finalize();
  });
}

async function run() {
  const resFrontend = await createZip(OUT_FRONTEND);
  const resBackend = await createZip(OUT_BACKEND);
  console.log(`✅ Built Chrome Extension Zip:`);
  console.log(`   - ${resFrontend.path} (${resFrontend.size} bytes)`);
  console.log(`   - ${resBackend.path} (${resBackend.size} bytes)`);
}

if (require.main === module) {
  run().catch(err => {
    console.error('❌ Failed to build extension zip:', err);
    process.exit(1);
  });
}

module.exports = { createZip, EXTENSION_FILES, EXT_DIR };
