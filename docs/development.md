[← Poe2 CraftHelper](../README.md)

# Build on Windows

Use Windows x64, PowerShell 7, .NET Framework 4.8 and Node.js 24. From the repository root run

```powershell
node --test tests/engine.test.cjs tests/bench.test.cjs tests/well.test.cjs
./build.ps1
./tests/updates.ps1
./dist/Poe2CraftHelper.exe --smoke
./dist/Poe2CraftHelper.exe --check-prices
./dist/Poe2CraftHelper.exe --check-updates
```

The build verifies a pinned Microsoft WebView2 NuGet package by SHA-256 and produces dist and a portable ZIP. The test modes return zero on success. Price and update checks require network access. The update test script uses disposable copies under .deps and tests checksum rejection, archive paths, installation and rollback. The workflow uploads the Windows artifact without publishing releases.

Use installed Playwright and Edge to run `node tests/ui.cjs` for screenshots and UI checks. `node tools/branding.cjs` packages the original forge hammer artwork into a multi-resolution Windows icon and the app logo. Open web/index.html in Edge for a snapshot preview without hotkey capture or live prices.

## Refreshing data

Run `./tools/download.ps1` from the repository root. This downloads bilingual equipment tables, currency tables, Trade mappings, exchange prices and missing artwork. Review the diff before committing. The parsers depend on upstream HTML and check the data for consistency. Update snapshot-dependent tests after reviewing changed rules or weights.

[Third-party notices](../licenses/README.md)
