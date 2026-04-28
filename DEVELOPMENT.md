# Development

This repository already contains version `1.0.0` of the WordPress plugin. The tooling here is intentionally minimal and follows a standard WordPress plugin workflow:

- `Composer` for PHP linting and WordPress coding standards
- `@wordpress/scripts` for JS linting, CSS linting, and formatting

## Requirements

- PHP `8.1+`
- Composer `2+`
- Node.js and npm for `@wordpress/scripts`

Note: the current local CLI on this machine is PHP `8.0.30`, which is below the plugin's declared minimum. Use PHP `8.1+` for linting and release validation.

## First-Time Setup

```bash
npm install
composer install
```

Or:

```bash
npm run install-deps
```

## Commands

```bash
npm run lint
npm run lint:fix
npm run format
npm run check-all
```

PHP only:

```bash
composer run lint:php
composer run lint:fix:php
```

Optional packaging:

```bash
npm run package
```

This creates `dist/wc-meta-debugger.zip` and excludes local development artifacts like `vendor/`, `node_modules/`, and `dist/`.
