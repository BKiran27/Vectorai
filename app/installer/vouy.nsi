!ifndef VERSION
  !define VERSION "0.1.0"
!endif

Unicode true
Name "Vectorai"
OutFile "..\dist\VectoraiSetup.exe"
InstallDir "$LOCALAPPDATA\Programs\Vectorai"
RequestExecutionLevel user
SetCompressor /SOLID lzma
Icon "..\assets\icon\vouy.ico"
UninstallIcon "..\assets\icon\vouy.ico"
BrandingText "Vectorai (based on Vouy by Woozlit)"
Caption "Vectorai"
XPStyle on
ShowInstDetails nevershow
AutoCloseWindow true

Page instfiles

Section "Vectorai"
  SetOutPath "$INSTDIR"
  File "..\dist\Vectorai.exe"
  SetOutPath "$INSTDIR\Licenses"
  File "..\..\LICENSE"
  File "..\..\LICENSES\*.txt"
  File "..\assets\licenses\*.txt"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\Vectorai.lnk" "$INSTDIR\Vectorai.exe"
  CreateShortCut "$DESKTOP\Vectorai.lnk" "$INSTDIR\Vectorai.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Vectorai" "DisplayName" "Vectorai"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Vectorai" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Vectorai" "Publisher" "Vectorai (based on Vouy by Woozlit)"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Vectorai" "UninstallString" "$INSTDIR\Uninstall.exe"
  Exec "$INSTDIR\Vectorai.exe"
SectionEnd

Section "Uninstall"
  Delete "$INSTDIR\Vectorai.exe"
  Delete "$INSTDIR\Licenses\LICENSE"
  Delete "$INSTDIR\Licenses\AGPL-3.0-or-later.txt"
  Delete "$INSTDIR\Licenses\Apache-2.0.txt"
  Delete "$INSTDIR\Licenses\geist-OFL.txt"
  Delete "$INSTDIR\Licenses\hugeicons-MIT.txt"
  Delete "$INSTDIR\Licenses\lobehub-icons-MIT.txt"
  Delete "$INSTDIR\Licenses\simple-icons-CC0.txt"
  RMDir "$INSTDIR\Licenses"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Vectorai.lnk"
  Delete "$DESKTOP\Vectorai.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Vectorai"
SectionEnd
