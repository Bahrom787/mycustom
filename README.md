# AETHER Custom

Персонализация Windows и iPhone: обои, виджеты, иконки, курсоры и темы в одном стиле на обоих
устройствах. Два нативных приложения с общим форматом тем.

> **Состояние: этап 2 из 10.** Приложение для Windows ставит статические обои из своей
> библиотеки на все мониторы или на один и возвращает исходные обои одной кнопкой. Подробно —
> в [ROADMAP.md](ROADMAP.md).

## Документы

- [docs/RUNNING.md](docs/RUNNING.md) — как запустить на ПК и на iPhone.
- [SPECIFICATION.md](SPECIFICATION.md) — что должно получиться.
- [ROADMAP.md](ROADMAP.md) — этапы, критерии готовности, что сделано и чем проверено.
- [docs/PLATFORM_LIMITATIONS.md](docs/PLATFORM_LIMITATIONS.md) — чего не позволяют Windows и iOS.
- [docs/THEME_FORMAT.md](docs/THEME_FORMAT.md) — формат темы.
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — дизайн-система.
- [docs/adr](docs/adr) — архитектурные решения.
- [CONTRIBUTING.md](CONTRIBUTING.md) — сборка и правила работы.
- [SECURITY.md](SECURITY.md) — модель угроз.

## Быстрый старт

```sh
corepack enable
pnpm install
pnpm check      # форматирование, линтер, типы, тесты, сборка интерфейса
cargo test      # валидатор тем на Rust
pnpm dev        # интерфейс в браузере: http://localhost:1420
```

Приложение для Windows (нужны Rust и Visual Studio Build Tools):

```sh
pnpm --filter @aether/desktop tauri dev
pnpm --filter @aether/desktop tauri build   # EXE и MSI в target/release/bundle
```

Пакет для iOS (нужен macOS с Xcode):

```sh
cd apps/ios/AetherKit && swift test
```

## Структура

```
apps/desktop          Windows-приложение: React + Tauri 2
apps/ios/AetherKit    Swift-пакет iOS-приложения
apps/ios/AetherApp    Приложение для iPhone и iPad (SwiftUI)
packages/             design-tokens, ui, i18n, theme-format
crates/aether-core    Библиотека обоев, SQLite, обратимые изменения рабочего стола
crates/aether-theme   Валидатор тем на Rust
crates/aether-windows Обои через IDesktopWallpaper
fixtures/             Общие примеры тем для TypeScript, Rust и Swift
docs/                 Документация
```

## Лицензия

Лицензия проекта пока не выбрана. До её появления код не лицензирован для использования
третьими лицами. Шрифт Onest распространяется по лицензии SIL Open Font License 1.1.

---

**English.** AETHER Custom personalizes Windows and iPhone with one theme format shared by two
native apps. The project is at stage 2 of 10: the Windows app sets static wallpapers from its own library on
all monitors or one, and restores the original wallpaper with one button.
Documentation is in Russian; the interface ships in Russian and English.
