# Summit

## Installing for someone

Start with the [installation guide](docs/INSTALL.md). Confirm the operating system, the user’s privacy preference and any change to automatic start. Use a release from gazhenko/summit-screensaver. Verify the selected asset against the release checksums. Never ask for a copy of a T3 database. Keep the operating system’s lock and password settings intact.

## Developing

- The drawing code under `src/` runs in Qt WebEngine, WKWebView and WebView2. Keep it local, dependency-free and usable without a live database.
- Keep activity selection in the shared SQL and labels in `src/activity.js`. Use synthetic fixtures for tests and screenshots. Never log titles or command text.
- Run `node --test` and the relevant platform build before submitting a patch. See [CONTRIBUTING.md](CONTRIBUTING.md).
- Check screenshots on a phone-sized display and a wide desktop. Use only sample data for published images.

## Publishing

Summit is a public MIT project on GitHub. Publish only reviewed files on the release branch. Keep machine-local branches, credentials, user files and diagnostic logs out of the public history.
