# Development

This repository already contains version `1.0.0` of the WordPress plugin. The files added here set up a local development workflow around that existing codebase.

## Requirements

- PHP `8.1+`
- Composer `2+`
- Node.js `24+` optional, only for the convenience `npm run ...` wrappers

Note: the current local CLI on this machine is PHP `8.0.30`, which is below the plugin's declared minimum. Use PHP `8.1+` for linting and release validation.

## First-Time Setup

```bash
composer install
```

## Commands

```bash
composer run lint
composer run lint:fix
composer run package
```

Or via npm wrappers:

```bash
npm run lint
npm run lint:fix
npm run package
```

## Packaging

`composer run package` creates `dist/wc-meta-debugger.zip` and excludes local development artifacts like `vendor/`, `node_modules/`, and `dist/`.
