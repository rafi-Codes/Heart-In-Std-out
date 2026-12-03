# Heart in stdout

A tiny, dependency-free web app for creating a personalized terminal-style love animation.

## Run locally

Open `index.html` in a browser, or serve this folder with any static file server. For example, with Python installed:

```powershell
python -m http.server 8000
```

Then visit `http://localhost:8000`.

For share links to work for other people, publish the folder on a public static host (for example, GitHub Pages) and generate links from that hosted URL. Links generated from `file://` or localhost only work on your own device.

## Share links

The generated link contains the animation settings and its creation time. Opening a valid link starts the animation automatically in a centered, enlarged terminal view. It stops working 24 hours after it was created. There is no backend or server-side storage; expiration is checked in the browser, so it is suitable for casual sharing rather than security-sensitive access.

## Animation

The 22-second sequence shows green ASCII rain for 3 seconds, the custom note for 5 seconds, a hollow heart drawn from the chosen text in 3 seconds and held for 3 seconds, cyber-style changing characters for 2 seconds and held for 3 seconds, then the final personalized question typed letter by letter over 3 seconds. The rain continues dimly behind the later scenes. Use **Replay** to play it again.
