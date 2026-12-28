Unicode true
!include "x64.nsh"
!include "WinVer.nsh"
!include "MUI2.nsh"
ManifestSupportedOS Win10
Name "Squad Arc"
!ifdef SANDBOX
OutFile "..\dist\SandboxSetup.exe"
!else
OutFile "..\dist\SquadArcSetup.exe"
!endif
InstallDir "$LOCALAPPDATA\Programs\SquadArc"
RequestExecutionLevel user
SetCompressor /SOLID lzma
Icon "..\desktop\icon.ico"
UninstallIcon "..\desktop\icon.ico"
AutoCloseWindow true
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\SquadArc"
!define EDGE "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"

!macro CheckRunning
 System::Call 'kernel32::OpenMutexW(i 0x100000, i 0, w "Local\SquadArc.MapClient") p.r0'
 StrCmp $0 0 ready
 System::Call 'kernel32::CloseHandle(p r0)'
 MessageBox MB_ICONEXCLAMATION|MB_OK "Закройте Squad Arc и повторите попытку." /SD IDOK
 SetErrorLevel 1
 Abort
 ready:
!macroend

!macro Runtime Title URL Args
 !ifdef SANDBOX
 SetErrorLevel 3
 Abort
 !else
 MessageBox MB_YESNO|MB_ICONQUESTION "Для Squad Arc нужен ${Title}. Загрузить с сайта Microsoft и установить?" /SD IDYES IDYES +2
 Abort
 DetailPrint "Загрузка ${Title}…"
 InitPluginsDir
 StrCpy $2 "$PLUGINSDIR\runtime.exe"
 System::Call 'urlmon::URLDownloadToFileW(p 0, w "${URL}", w "$2", i 0, p 0) i.r0'
 StrCmp $0 0 +2
 Goto fail
 System::Call 'kernel32::SetEnvironmentVariableW(w "SQUADARC_RUNTIME", w r2)'
 nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command "$$s=Get-AuthenticodeSignature -LiteralPath $$env:SQUADARC_RUNTIME ; if ($$s.Status -ne $\'Valid$\' -or $$s.SignerCertificate.Subject -notmatch $\'^CN=Microsoft Corporation,$\') {exit 1}"'
 Pop $0
 Pop $1
 StrCmp $0 0 +2
 Goto fail
 ClearErrors
 ExecWait '"$2" ${Args}' $0
 IfErrors fail
 Delete "$2"
 StrCmp $0 0 +2
 StrCmp $0 3010 +1 fail
 !endif
!macroend

Function .onInit
 ${IfNot} ${RunningX64}
 ${OrIfNot} ${AtLeastWin10}
   MessageBox MB_ICONSTOP|MB_OK "Требуется Windows 10 или 11 x64." /SD IDOK
   Abort
 ${EndIf}
 !insertmacro CheckRunning
FunctionEnd
Function un.onInit
 !insertmacro CheckRunning
FunctionEnd

Section
 SetRegView 32
 IfFileExists "$PROGRAMFILES64\dotnet\shared\Microsoft.WindowsDesktop.App\10.0.*" dotnetFound
 StrCpy $0 0
 next:
 EnumRegValue $1 HKLM "SOFTWARE\dotnet\Setup\InstalledVersions\x64\sharedfx\Microsoft.WindowsDesktop.App" $0
 StrCmp $1 "" needDotnet
 StrCpy $1 $1 5
 StrCmp $1 "10.0." dotnetFound
 IntOp $0 $0 + 1
 Goto next
 needDotnet:
 !insertmacro Runtime ".NET Desktop Runtime 10 x64" "https://aka.ms/dotnet/10.0/windowsdesktop-runtime-win-x64.exe" "/install /passive /norestart"
 dotnetFound:
 ReadRegStr $0 HKLM "${EDGE}" "pv"
 StrCmp $0 "" +2
 StrCmp $0 "0.0.0.0" +1 edgeFound
 ReadRegStr $0 HKCU "${EDGE}" "pv"
 StrCmp $0 "" +2
 StrCmp $0 "0.0.0.0" +1 edgeFound
 !insertmacro Runtime "WebView2 Runtime" "https://go.microsoft.com/fwlink/p/?LinkId=2124703" "/silent /install"
 edgeFound:
 SetOutPath "$INSTDIR"
 File /r "..\dist\package\*.*"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 !ifndef SANDBOX
 CreateShortcut "$SMPROGRAMS\Squad Arc.lnk" "$INSTDIR\SquadArc.exe"
 CreateShortcut "$DESKTOP\Squad Arc.lnk" "$INSTDIR\SquadArc.exe"
 WriteRegStr HKCU "${KEY}" "DisplayName" "Squad Arc"
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "0.5.0"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\SquadArc.exe"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 IfSilent +2
 Exec '"$INSTDIR\SquadArc.exe"'
 !endif
 !ifndef SANDBOX
 Goto end
 fail:
 MessageBox MB_ICONSTOP|MB_OK "Не удалось получить или установить компонент Microsoft. Установите .NET Desktop Runtime 10 x64 и WebView2 Runtime и повторите попытку." /SD IDOK
 SetErrorLevel 1
 Abort
 end:
 !endif
SectionEnd
Section "Uninstall"
 !include "..\dist\remove.nsh"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
 !ifndef SANDBOX
 Delete "$SMPROGRAMS\Squad Arc.lnk"
 Delete "$DESKTOP\Squad Arc.lnk"
 DeleteRegKey HKCU "${KEY}"
 !endif
SectionEnd
