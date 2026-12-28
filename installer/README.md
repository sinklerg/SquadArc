# Проверка установщика

Тест использует отдельный рабочий стол Windows без переключения экрана. Установщик SandboxSetup.exe не создаёт ярлыки, не устанавливает компоненты и не меняет записи удаления. Для запуска нужны уже установленные .NET Desktop Runtime 10 x64 и WebView2, а также Python для тестовой обвязки с pywin32, psutil и Playwright.

Из корня проекта соберите оба варианта установщика и отдельную сборку без системного ввода. Затем подготовьте кэш для проверки восстановления и запустите тест.

```powershell
.\installer\build.ps1
dotnet publish desktop/SquadArc.csproj -c Release -p:DefineConstants=ISOLATED -o dist/test-host
New-Item -ItemType Directory -Force dist/map-first-run/web
Copy-Item desktop/assets.json dist/map-first-run
Copy-Item desktop/web/maps.json dist/map-first-run/web
dotnet run --project maptests/MapTests.csproj -c Release -- dist/map-first-run --online
python installer/check.py
```

Тест устанавливает файлы во временную папку, сверяет содержимое, подставляет тестовую сборку и открывает интерфейс на частном рабочем столе Windows. В тестовой папке пропущена одна подложка и повреждена одна сетка. После проверки восстановления и переключения нескольких карт тест запускает удаление. Для воспроизведения сравнения памяти в `installer/memory.py` нужны также сборка 0.4 с `DefineConstants=ISOLATED` в `dist/old-host` и её карты в `App04/web/maps`.
