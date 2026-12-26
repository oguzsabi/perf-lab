import { THIRD_PARTY } from '../lib/config.mjs';

// Served from the second port, like a script from another company.
export const thirdPartyScript = `// chat-and-tracking tag
(function () {
  function burn(ms) { const end = performance.now() + ms; let x = 0; while (performance.now() < end) x += Math.sqrt(x + 1); return x; }
  function scanPage() { burn(600); }
  function buildVisitorProfile() { burn(700); }
  function startSessionReplay() { burn(600); }
  function drawChatWidget() { burn(500); const b = document.getElementById('chat-box'); if (b) b.textContent = 'Chat is ready. How can we help?'; }
  [scanPage, buildVisitorProfile, startSessionReplay, drawChatWidget].forEach((job, i) => setTimeout(job, 400 + i * 900));
})();`;

export default {
  id: 'third-party', group: 'Loading', tab: 'Heavy third-party script',
  title: 'A script from another company blocks the page',
  problem: 'A chat and tracking script loads on every visit and keeps the main thread busy for more than two seconds.',
  see: 'The page appears quickly, but the counter stops and jumps several times. Type in the box right after the page loads: letters arrive late, all at once.',
  steps: [
    `Open the <b>Network</b> panel and press <b>Run again</b>. <code>tag.js</code> comes from another address (<code>${THIRD_PARTY.replace('http://', '')}</code>). It is less than 1 kB, so its size tells you nothing about its cost.`,
    'Open the <b>Performance</b> panel and click <b>Record and reload</b>. The <b>Main</b> track has four long grey blocks with red stripes.',
    'Click a block. The summary names the function and the file <code>tag.js</code>.',
    'Open the <b>3rd parties</b> insight to see main-thread time per company, or tick <b>Dim 3rd parties</b> to fade everything that is not yours.',
  ],
  why: '<code>async</code> only means that the download does not block. When the script runs, it still uses the same main thread as your page, and your page waits.',
  fix: 'First ask if you need it. If you do, load it when somebody wants it: show a simple button that looks like the chat, and load the real script on click.',
  bad: `<script async src="https://chat.example/tag.js"></script>`,
  good: `chatButton.addEventListener('click', () => {\n  const s = document.createElement('script');\n  s.src = 'https://chat.example/tag.js';\n  document.head.append(s);\n}, { once: true });`,
  metrics: ['blocked', 'longest', 'inp'], waits: { inp: 'Type or click to measure' }, words: ['thirdparty', 'mainthread', 'longtask', 'inp'],
  head: (fix) => fix ? '' : `<script async src="${THIRD_PARTY}/tag.js"></script>`,
  demo: (fix) => `<h3>Search trips</h3><div class="row"><input id="q" placeholder="Type here right away" aria-label="Search trips"><span>Counter: <b id="count" style="display:inline-block;min-width:5ch;font-variant-numeric:tabular-nums">0</b></span></div>
<div class="tile" style="margin-top:12px"><b>Support</b><span id="chat-box">${fix ? 'Questions? Open the chat.' : 'Chat is loading'}</span></div><p class="note">The script is a stand-in. It only keeps the processor busy, and tracks nothing.</p>${fix ? '<p style="margin:12px 0 0"><button id="open-chat">Open chat</button></p><p class="note">Opening the chat still costs the same two seconds. Only people who want the chat pay for it now.</p>' : ''}
<script>
const count = document.getElementById('count');
(function tick() { count.textContent = Math.round(performance.now() / 10); requestAnimationFrame(tick); })();
${fix ? `document.getElementById('open-chat').addEventListener('click', () => {
  const s = document.createElement('script'); s.src = '${THIRD_PARTY}/tag.js'; document.head.append(s);
}, { once: true });` : ''}
</script>`,
};
