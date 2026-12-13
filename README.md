# DevHub

One app, two builds: Android (APK) and Windows (installer .exe). The app talks directly to the DevHub Supabase project, so there is no server to run. The folder `web/` is the "email verified" page, published on GitHub Pages.

## Build and publish
1. Create a GitHub repo (public) and upload `devhub-app.zip`.
2. Create `.github/workflows/build-apps.yml` and paste in the contents of `build-apps.yml`.
3. Repo Settings -> Pages -> Source: **GitHub Actions** (one time).
4. Actions tab -> run "Build DevHub apps". Download `devhub-android-apk` and `devhub-windows-exe`. The verification page is published at `https://YOUR-USERNAME.github.io/YOUR-REPO/`.

## Supabase settings (dashboard)
- Authentication -> Emails -> SMTP Settings: enable custom SMTP (Gmail: host smtp.gmail.com, port 465, username = your Gmail, password = a Gmail App Password, sender = your Gmail).
- Authentication -> Sign In / Providers -> Email: turn **Confirm email ON**.
- Authentication -> URL Configuration: set Site URL to the Pages URL above, and add `https://YOUR-USERNAME.github.io/**` to Redirect URLs.

## How verification works
Sign up -> Supabase emails a link -> link opens the verification page -> page opens `devhub://auth?...` -> the app signs the user in and shows the dashboard. Install the app first (Windows: run the installer once so `devhub://` is registered).

## Status
The app code typechecks and builds. The APK, Windows installer, Pages deploy and the full email flow are untested.
