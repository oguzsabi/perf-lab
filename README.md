# Perf Lab

**24 real web performance problems you can see on the page, find in Chrome DevTools, and compare with the fix.**

Most articles tell you what a bad LCP or a memory leak is. Here you open a tab and the page really is slow, really jumps or really leaks. Each tab explains how to find the cause in DevTools, and one click shows the same page without the mistake.

![The "too many small files" tab. On the left, 90 icons load in small groups for three seconds. On the right, the fixed version shows them all at once.](docs/broken-vs-fixed.gif)

## Start

You need [Node](https://nodejs.org) 24.2 or newer and Chrome. There are no packages to install.

```bash
git clone https://github.com/oguzsabi/perf-lab.git
cd perf-lab
npm start
```

Open <http://localhost:4600>, ideally in an Incognito window, so your extensions do not disturb the measurements.

## What a tab gives you

![The "image too big" tab, with the photo half loaded](docs/image-tab.jpg)

- **The problem, live**, with a Broken / Fixed switch
- **Measured numbers** from the browser's own performance data, rated Good, Needs work or Poor. After you have opened both versions, you see them side by side.
- **Steps for DevTools:** which panel to open, what to click and what to look for
- **Why it happens and how to fix it**, with the broken and the fixed code
- **Every term explained** at the bottom of the page

For example, this is what the steps in the "layout thrashing" tab lead to. DevTools names the function and the line that cause the problem:

![Chrome DevTools Performance panel with a long red task and the Forced reflow insight pointing at the resizeBars function](docs/devtools.jpg)

## The problems

In the sidebar, **Top problems** comes first: eight hand-picked common problems, each also listed in its own category.

| | Tab | What goes wrong | Where you find it |
|---|---|---|---|
| **Loading** | Slow server response | three database queries run one after another | Network, Timing |
| | Render-blocking files | CSS and JavaScript stop the first drawing | Performance, Render-blocking requests |
| | Main image found late | only a script knows about the main image | Performance, LCP breakdown |
| | Requests one by one | `await` in a loop | Network, Waterfall |
| | Heavy third-party script | a chat script blocks the main thread | Performance, 3rd parties |
| | Slow service worker | the worker makes extra requests for every file | Network, Timing; Application |
| **Files and code** | Image too big | a 4.5 MB PNG in a small box | Network, Size |
| | Heavy video | the whole file must arrive before it plays | Network, Media filter |
| | Text not compressed | more than 3 MB of JSON without gzip | Network, Headers |
| | No caching | `no-store` on photos that never change | Network, Size |
| | Too many small files | 90 icons, six at a time | Network, Waterfall |
| | HTTP/1.1 or HTTP/2 | the same files over both protocols | Network, Protocol |
| | Invisible text | text hidden until its font arrives | Performance, Font display |
| | Unused JavaScript | 99.9% of the bundle never runs | Coverage |
| **Layout stability** | Images without size | text jumps when each photo loads | Performance, Layout shifts |
| | Late banner | buttons move away before you click | Performance, Layout shifts |
| **Interaction** | Click freezes the page | one task of 800 ms | Performance, INP breakdown |
| | Fast here, slow on a phone | fine on a laptop, Poor on a slow processor | Performance with CPU throttling |
| | Layout thrashing | reading and writing sizes in a loop | Performance, Forced reflow |
| | Jerky animation | animating `left` instead of `transform` | Rendering, Paint flashing |
| | Slow scrolling | JavaScript takes over the scrolling | Performance; Rendering |
| | Too many elements | 40,000 rows in the page | Performance, Optimize DOM size |
| **Over time** | Memory leak | closed popups stay in memory | Memory, Heap snapshot |
| | Slow back button | headers forbid the back/forward cache | Application, Back/forward cache |

## How it stays honest

- **The problems are real.** The server waits, the files are large, the listeners leak, and the numbers are measured while you watch. Only the work behind them is a stand-in: there is no database or chat company, so the server waits and the script calculates for the same time.
- **Both versions get the same network.** Localhost is too fast to show loading problems, so the server sends each file like an 8 Mbit/s connection with a 40 ms delay. Some files wait longer. Files do not share the speed, which is simpler than a real network. The two versions differ in the mistake and its fix, nothing else that changes the result.
- **Each tab is its own page load**, so one problem cannot change the numbers of another.
- **The limits are Google's** for TTFB, FCP, LCP, CLS and INP. Other numbers use this project's own limits, and the page says which.
- **A script checks it.** `npm run check` opens all 48 pages in Chrome, clicks and scrolls like a user, and fails unless the broken version is measured as Poor and the fixed one as Good. Two tabs get an extra look, because a script in the page cannot see how smooth they are: for the animation it asks Chrome how much layout work there is, and for scrolling it counts the pictures Chrome really draws.

The DevTools names were checked in Chrome 159. They can change in other versions.

## Good to know

- **The HTTP/2 tab shows a certificate warning.** Browsers use HTTP/2 only over HTTPS, so the server makes its own certificate with `openssl` the first time it starts. It stays in `.cert/`, is not in git, and nothing on your computer trusts it. Click Advanced, then Proceed to localhost. Without `openssl`, the fixed version of that one tab does not open.
- **The phone tab needs one setting.** A page cannot slow down your processor, so set CPU to 6× slowdown in the Performance panel first.
- **Only your computer can open it.** The server listens on ports 4600 to 4602 of `127.0.0.1`. Port 4601 plays the part of another company's server. For other ports, use `PORT=4700 npm start`.
- **It is not on the web** because most problems need a server that misbehaves on purpose.
- **HTTP/3 is not covered.** It needs a certificate that Chrome accepts without a warning, and Node 26.7 has no HTTP/3 server built in.
- It was built and tested on macOS with Node 26.7. Linux and Windows are not tested yet.

## Work on it

```bash
npm test                      # quick tests
npm run check                 # all tabs in headless Chrome, about two and a half minutes
npm run check -- long-task    # one tab
```

If the check does not find Chrome, set `CHROME=/path/to/chrome`.

| Path | What it holds |
|---|---|
| `labs/` | the tabs: texts, demo and files of each problem |
| `lib/net.mjs` | the network simulation |
| `lib/client.js` | the measuring script that runs on every page |
| `lib/shell.mjs` | the page around each demo, and the start page |
| `check.mjs` | the check in Chrome |
| `tools/make-assets.mjs` | draws the pictures and the video (macOS and `ffmpeg`, only needed to change them) |

To add a tab, add an object to a file in `labs/`. The first entry in `metrics` is the number the check judges, `demo(fix)` returns the HTML of both versions, `assets` holds its files, and `act` lists the clicks for the check.

## Licence

[MIT](LICENSE). The font in `assets/` is Geist Mono, under the [SIL Open Font License 1.1](assets/geist-mono-OFL.txt).
