param([string]$Compiler = 'makensis.exe')
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    dotnet publish desktop/SquadArc.csproj -c Release -o App05 -p:DebugType=None -p:DebugSymbols=false
    if ($LASTEXITCODE) {throw 'Publish failed'}
    $output = Join-Path $PWD 'dist\package'
    if (Test-Path -LiteralPath $output) {
        $existing = Get-Item -LiteralPath $output
        if ($existing.FullName -ne $output -or $existing.Attributes -band [IO.FileAttributes]::ReparsePoint) {throw 'Unexpected output path'}
        $backup = Join-Path $PWD ('dist\package-' + [guid]::NewGuid().ToString('N'))
        Move-Item -LiteralPath $existing.FullName -Destination $backup
    }
    New-Item -ItemType Directory -Force -Path "$output\web" | Out-Null
    $assets = @('SquadArc.exe','SquadArc.dll','SquadArc.deps.json','SquadArc.runtimeconfig.json','assets.json','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')
    foreach ($asset in $assets) { Copy-Item -LiteralPath "App05\$asset" -Destination $output }
    Get-ChildItem -LiteralPath App05\web -File | Copy-Item -Destination "$output\web"
    $nuget = if ($env:NUGET_PACKAGES) {$env:NUGET_PACKAGES} else {Join-Path $HOME '.nuget\packages'}
    $version = ([xml](Get-Content desktop\SquadArc.csproj -Raw)).Project.ItemGroup.PackageReference.Version
    foreach($name in 'LICENSE.txt','NOTICE.txt'){
        Copy-Item -LiteralPath "$nuget\microsoft.web.webview2\$version\$name" -Destination "$output\WebView2-$name"
    }
    $remove = foreach ($file in Get-ChildItem -LiteralPath $output -File -Recurse) {
        'Delete "$INSTDIR\' + $file.FullName.Substring($output.Length+1) + '"'
    }
    foreach($entry in (Get-Content desktop\web\maps.json -Raw | ConvertFrom-Json)){
        if ($entry.id -notmatch '^[a-z0-9]+$'){throw 'Invalid map id'}
        foreach($ext in '.arc','.webp','.ok','.arc.part','.webp.part'){
            $remove += 'Delete "$INSTDIR\web\maps\' + $entry.id + $ext + '"'
        }
    }
    $remove += 'RMDir "$INSTDIR\web\maps"','RMDir "$INSTDIR\web"'
    Set-Content -LiteralPath dist\remove.nsh -Value $remove -Encoding ascii
    & $Compiler /V2 /INPUTCHARSET UTF8 installer\setup.nsi
    if ($LASTEXITCODE) {throw 'NSIS failed'}
    & $Compiler /V2 /INPUTCHARSET UTF8 /DSANDBOX installer\setup.nsi
    if ($LASTEXITCODE) {throw 'NSIS sandbox failed'}
    Get-Item dist\SquadArcSetup.exe | Select-Object FullName,Length
} finally {Pop-Location}
