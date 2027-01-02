# AETHER Custom для iOS

Сейчас здесь Swift-пакет `AetherKit` — общий код будущего приложения:

| Модуль | Содержимое |
| --- | --- |
| `AetherDesign` | Дизайн-токены (`Tokens.generated.swift` создаётся командой `pnpm tokens`) и преобразование цветов в `SwiftUI.Color` |
| `AetherTheme` | Модель манифеста темы и проверка версии формата |

Проект Xcode с приложением и расширением виджетов появится на этапе 6, см.
[ROADMAP.md](../../ROADMAP.md).

## Проверка

Нужен macOS с Xcode 15 или новее:

```sh
cd apps/ios/AetherKit
swift test
```

Без Mac пакет проверяет задание `ios` в GitHub Actions на каждом Pull Request.

## Что важно знать

- Пакет написан на Linux и до первого запуска CI не компилировался. Статус — в ROADMAP.md.
- `ThemeManifest` пока не выполняет полную проверку темы, которую делают реализации на
  TypeScript и Rust. До этапа 6 им можно читать только темы из состава приложения.
- Ограничения iOS, которые определяют возможности приложения, перечислены в
  [docs/PLATFORM_LIMITATIONS.md](../../docs/PLATFORM_LIMITATIONS.md).
