import { registerPlugin } from '@capacitor/core';

const NativeUpdater = registerPlugin('AsthaUpdater');
const NativeBackup = registerPlugin('AsthaBackup');
window.downloadAsthaBackup = async function (options) {
  if (!window.Capacitor?.isNativePlatform?.()) return null;
  return NativeBackup.save(options);
};
let availableUpdate = null;

function setStatus(message) {
  const el = document.getElementById('asthaUpdateStatus');
  if (el) el.textContent = message;
}

function parseVersion(value) {
  const match = String(value || '').match(/(\d+(?:\.\d+)*)/);
  return match ? match[1].split('.').map(Number) : [0];
}

function isNewer(remote, local) {
  const a = parseVersion(remote), b = parseVersion(local);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0, y = b[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

window.checkAsthaUpdate = async function () {
  const button = document.getElementById('asthaInstallUpdate');
  if (button) button.hidden = true;
  setStatus('আপডেট খোঁজা হচ্ছে...');
  try {
    const response = await fetch('https://api.github.com/repos/nahidsheck-lgtm/Astha.somiti/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store'
    });
    if (!response.ok) throw new Error('আপডেট সার্ভার থেকে তথ্য পাওয়া যায়নি');
    const release = await response.json();
    const asset = (release.assets || []).find(item => item.name === 'Astha-Somiti.apk');
    if (!asset || !asset.browser_download_url) throw new Error('নতুন APK পাওয়া যায়নি');
    const remoteVersion = String(release.tag_name || '').replace(/^v/i, '');
    const localVersion = document.querySelector('meta[name="astha-build-version"]')?.content || '0';
    if (!isNewer(remoteVersion, localVersion)) {
      availableUpdate = null;
      setStatus('আপনার অ্যাপটি সর্বশেষ সংস্করণে আছে।');
      return;
    }
    availableUpdate = { url: asset.browser_download_url, version: remoteVersion };
    setStatus('নতুন সংস্করণ পাওয়া গেছে: ' + remoteVersion);
    if (button) button.hidden = false;
  } catch (error) {
    setStatus((error && error.message) || 'আপডেট পরীক্ষা করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।');
  }
};

// Automatically check for updates shortly after launch and periodically while the app is open.
let asthaAutoUpdateStarted = false;
function startAsthaAutoUpdateChecks() {
  if (asthaAutoUpdateStarted) return;
  asthaAutoUpdateStarted = true;
  const runCheck = () => {
    if (navigator.onLine && typeof window.checkAsthaUpdate === 'function') {
      window.checkAsthaUpdate();
    }
  };
  window.setTimeout(runCheck, 2500);
  window.setInterval(runCheck, 6 * 60 * 60 * 1000);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startAsthaAutoUpdateChecks, { once: true });
} else {
  startAsthaAutoUpdateChecks();
}
window.addEventListener('online', () => window.setTimeout(startAsthaAutoUpdateChecks, 1000));

window.installAsthaUpdate = async function () {
  if (!availableUpdate) return;
  setStatus('আপডেট ডাউনলোড শুরু হচ্ছে...');
  try {
    await NativeUpdater.install({ url: availableUpdate.url });
    setStatus('ডাউনলোড শুরু হয়েছে। শেষ হলে Android ইনস্টল করার অনুমতি চাইবে।');
  } catch (error) {
    const message = String(error?.message || error || '');
    if (/not implemented|plugin|unavailable/i.test(message)) {
      window.open(availableUpdate.url, '_blank');
      setStatus('APK ডাউনলোডের জন্য ব্রাউজার খোলা হয়েছে। ডাউনলোড শেষে ফাইলটি খুলে Install চাপুন।');
      return;
    }
    setStatus(message || 'আপডেট শুরু করা যায়নি।');
  }
};
