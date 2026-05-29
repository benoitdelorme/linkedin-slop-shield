# LinkedIn AI Post Hider

![Why](./why.png)

> Does anyone have an AI tool to remove every mention of AI from my feed?
> Like permanently. Never again. Nothing?
>
> It takes up too much space. We do not know. So let us get on with our lives,
> experiment, revise our processes, enjoy it if possible, but otherwise,
> staying quiet will be a great option, in the absence of certainties that
> do not exist.
>
> Enough with the prophecies.

Chrome MV3 extension that hides LinkedIn posts containing AI-related terms.

## Local Installation

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click `Load unpacked`.
4. Select this folder.
5. After each change, click the extension reload button, then reload the
   LinkedIn tab.

## How It Works

- The extension only runs on LinkedIn pages that display posts: `/feed/`,
  `/posts/`, and `/search/results/content/`.
- It scans `[data-display-contents]` elements after a delay to avoid modifying
  the DOM during LinkedIn's initial render.
- It uses a `MutationObserver` to handle lazy-loaded posts.
- When a post contains an AI-related keyword, the post container is hidden.
- It does not make any `fetch` calls or load any external resources.

## Debug

In the LinkedIn console, the extension prints:

```text
[LinkedIn AI Hider] active on linkedin.com
```

To display hidden posts in the console:

```js
localStorage.setItem("linkedin-ai-filter-debug", "1");
location.reload();
```

Useful commands in the LinkedIn console:

```js
__linkedinAiHider.count();
__linkedinAiHider.scan();
__linkedinAiHider.diagnose();
```

`count()` returns the number of `[data-display-contents]` elements found on the
page. `diagnose()` displays a table with the first blocks found, indicates
whether a parent post was found, and whether the text matches the AI keywords.
