# Security

Please report security problems privately with **Report a vulnerability** on this repository's Security tab, not in a public issue. If you don't see that button, open an issue that asks a maintainer for a private contact, without any details.

What we rely on:

- Players' programs are data run by our own interpreter. There is no `eval`, and the content security policy blocks it.
- Every run has a hard limit, so no program can freeze the page.
- There are no accounts and no tracking. Progress stays in the player's browser.
- New dependency releases wait three days before we can install them, and packages can't run install scripts.
