# GitHub Actions — ORIGIN

## Secretos requeridos

GitHub → repo `origin-app` → Settings → Secrets and variables → Actions → New repository secret

| Nombre | Valor |
|---|---|
| EXPO_TOKEN | Token de expo.dev/settings/access-tokens |
| CLOUDFLARE_API_TOKEN | Token con permiso Cloudflare Pages: Edit |
| CLOUDFLARE_ACCOUNT_ID | d2c92859aa08d5eb7711a585e9a8656a |

## Release del APK

1. Bump `version` y `versionCode` en `app.json`
2. `git add app.json && git commit -m "chore: bump v1.2.3"`
3. `git tag v1.2.3 && git push && git push --tags`

Link permanente: https://github.com/ZurielLarios/origin-app/releases/latest/download/Origin.apk

## Deploy Landing + PWA

`git push` a master dispara el deploy automático.
