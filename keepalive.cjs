/* 保活：定时唤醒 Render 免费实例。
 *
 * Render 免费实例长时间没有入站流量会被平台挂起（页面显示 Service Suspended），
 * 而挂起之后连外部请求都唤不醒，只能在控制台手动恢复。所以这里每隔一段时间
 * 主动访问一次自己的健康检查，让平台始终认为服务有流量。
 *
 * 用法：
 *   node keepalive.cjs          常驻循环，每 10 分钟 ping 一次
 *   node keepalive.cjs --once   只 ping 一次（给外部定时器用，例如 cron-job.org）
 *
 * 环境变量：
 *   KEEPALIVE_URL          覆盖默认目标地址
 *   KEEPALIVE_PATH         覆盖默认健康检查路径
 *   KEEPALIVE_INTERVAL_MS  覆盖默认间隔（默认 10 分钟，必须小于 Render 的 15 分钟空闲阈值）
 *   KEEPALIVE_ENABLED=false 关闭保活
 */

const DEFAULT_URL = 'https://windows11pro.onrender.com';
const DEFAULT_PATH = '/';
const DEFAULT_INTERVAL_MS = 10 * 60 * 1000;
const FIRST_DELAY_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 10 * 1000;

const intervalMs = Number(process.env.KEEPALIVE_INTERVAL_MS || DEFAULT_INTERVAL_MS);
const target = String(process.env.KEEPALIVE_URL || DEFAULT_URL).replace(/\/+$/, '');
const path = process.env.KEEPALIVE_PATH || DEFAULT_PATH;
const once = process.argv.includes('--once');

let attempts = 0;
let ok = 0;
let failed = 0;
let lastStatus = 0;
let lastError = '';

async function ping() {
  if (!target) return false;
  attempts += 1;
  try {
    const res = await fetch(target + path, {
      headers: { 'User-Agent': 'paperpick-keepalive/1.0' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    lastStatus = res.status;
    if (res.ok) {
      ok += 1;
      lastError = '';
      console.log('[keepalive]', res.status, target + path);
      return true;
    }
    failed += 1;
    lastError = 'HTTP ' + res.status;
  } catch (err) {
    failed += 1;
    lastStatus = 0;
    lastError = err && err.message ? err.message : String(err);
  }
  console.warn('[keepalive] failed:', lastError);
  return false;
}

function start() {
  if (!target) {
    console.warn('[keepalive] 未配置目标地址，保活未启动');
    return null;
  }
  if (!Number.isFinite(intervalMs) || intervalMs < 1000) return null;
  if (once) {
    ping().then(() => process.exit(0));
    return true;
  }
  const tick = async () => {
    await ping();
    const timer = setTimeout(tick, intervalMs);
    if (timer.unref) timer.unref();
  };
  const timer = setTimeout(tick, FIRST_DELAY_MS);
  if (timer.unref) timer.unref();
  console.log('[keepalive] 每', Math.round(intervalMs / 60000), '分钟唤醒一次 ->', target + path);
  return true;
}

function status() {
  return { enabled: Boolean(target), intervalMs, target, path, attempts, ok, failed, lastStatus, lastError };
}

module.exports = { start, ping, status };

if (String(process.env.KEEPALIVE_ENABLED || 'true').toLowerCase() !== 'false') start();
