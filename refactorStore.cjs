const fs = require('fs');
const path = require('path');
const file = path.join('c:/Users/90544/OneDrive/Masaüstü/Yeni klasör (3)/src/pages/AdminPanel.tsx');
let content = fs.readFileSync(file, 'utf8');

// 1. Types Replacements
content = content.replace(/type AdminTab = 'dashboard' \| 'users' \| 'series' \| 'reports' \| 'comments' \| 'tags' \| 'pages' \| 'settings' \| 'cloudflare';/, "type AdminTab = 'dashboard' | 'users' | 'series' | 'reports' | 'comments' | 'tags' | 'pages' | 'store' | 'settings' | 'cloudflare';");
content = content.replace(/type SettingsSubTab = 'general' \| 'reading' \| 'tiers' \| 'store' \| 'themes' \| 'ads';/, "type SettingsSubTab = 'general' | 'reading' | 'tiers' | 'themes' | 'ads';");

// 2. Sidebar Link Addition
content = content.replace(/\['pages', 'Dinamik Sayfalar', Save\],/, "['pages', 'Dinamik Sayfalar', Save], ['store', 'Mağaza Düzenleyici', Upload],");

// 3. Move the block
const storeSubTabRegex = /\{\s*settingsSubTab === 'store' \? \(\s*<div className="space-y-6">[\s\S]*?<\/div>\s*\)\s*:\s*null\s*\}/;
const match = content.match(storeSubTabRegex);
if (!match) {
  console.log('Could not find storeSubTab block!');
  process.exit(1);
}
let storeContent = match[0];

// Remove it from current location
content = content.replace(storeSubTabRegex, '');

// Change the condition inside storeContent
storeContent = storeContent.replace(/settingsSubTab === 'store' \? \(/, "activeTab === 'store' && (");
storeContent = storeContent.replace(/\)\s*:\s*null\s*\}$/, ")}");

// Inject it before activeTab === 'tags'
content = content.replace(/\{\s*activeTab === 'tags'/, storeContent + '\n            {activeTab === \'tags\'');

fs.writeFileSync(file, content);
console.log('Successfully refactored AdminPanel store tab.');
