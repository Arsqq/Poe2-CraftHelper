[← Poe2 CraftHelper](../README.md)

# Сборка для Windows x64

В PowerShell из корня проекта выполните `./build.ps1`. Скрипт проверит SHA-256 пакета WebView2 из NuGet, скомпилирует Overlay.cs системным компилятором и соберёт dist и ZIP. Для разработки интерфейса можно открыть web/index.html в Edge без нативного захвата и обновления валюты. Для тестов нужен Node.js 24.

```powershell
node --test tests/engine.test.cjs
./build.ps1
./dist/Poe2CraftHelper.exe --smoke
./dist/Poe2CraftHelper.exe --check-prices
```

Два последних режима завершаются с кодом 0 при успешной проверке. Для UI-проверки с установленными Playwright и Edge используйте `node tests/ui.cjs`. Обновление снимка разработчиком — `./tools/download.ps1`. Проверьте изменения перед коммитом. GitHub Actions собирает переносимый артефакт без автоматической публикации релиза.

Значок приложения собирается из web/sigil.svg командой `node tools/branding.cjs`. Скрипт также сохраняет контрольные изображения шапки и кнопки в .deps. Запустите его после сборки с установленными Playwright и Edge.

## Данные и права

* [PoE2DB](https://poe2db.tw/us/Modifiers) — названия, группы, веса, уровни, диапазоны и эффекты эссенций. [PoE2Craft](https://poe2craft.com/codex/mechanics) — справочник механик и [симулятор](https://poe2craft.com/simulator) для ручной проверки. Программа считает локально и не получает результаты симуляции с этого сайта.
* Ориентиры по рабочему процессу — [LazyPoe2](https://github.com/andyanthoine/LazyPoe2) и [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2). Сопоставления торговых идентификаторов извлечены из английского stats.ndjson второго проекта. Уведомление MIT в EXCHANGE-LICENSE.txt. Шрифт Manrope распространяется по OFL, см. web/OFL.txt. Сборка включает лицензии WebView2. Права на игровые данные остаются у их владельцев.

Котировки поставляет [poe.ninja](https://poe.ninja/docs/api). Лицензии сторонних компонентов относятся к соответствующим материалам.
