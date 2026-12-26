#ifndef VERSION
  #define VERSION "0.1.39"
#endif

[Setup]
AppName=Vectorai
AppVersion={#VERSION}
AppPublisher=Vectorai (based on Vouy by Woozlit)
VersionInfoVersion={#VERSION}
VersionInfoCompany=Vectorai (based on Vouy by Woozlit)
VersionInfoDescription=Vectorai Installer
DefaultDirName={autopf}\Vectorai
DefaultGroupName=Vectorai
DisableProgramGroupPage=yes
DisableDirPage=yes
DisableReadyPage=yes
DisableWelcomePage=yes
WizardStyle=modern
WizardSizePercent=100
OutputDir=..\dist
OutputBaseFilename=VectoraiSetup
SetupIconFile=..\..\assets\branding\windows\vectorai.ico
Compression=lzma2
SolidCompression=yes
PrivilegesRequired=lowest
UninstallDisplayIcon={app}\Vectorai.exe
ChangesAssociations=yes
CloseApplications=force

[Files]
Source: "..\..\LICENSE"; DestDir: "{app}\licenses"; Flags: ignoreversion
Source: "..\..\LICENSES\*.txt"; DestDir: "{app}\licenses"; Flags: ignoreversion
Source: "..\assets\licenses\*.txt"; DestDir: "{app}\licenses"; Flags: ignoreversion
Source: "..\target\release\vouy-app.exe"; DestDir: "{app}"; DestName: "Vectorai.exe"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\Vectorai"; Filename: "{app}\Vectorai.exe"; IconFilename: "{app}\Vectorai.exe"
Name: "{autodesktop}\Vectorai"; Filename: "{app}\Vectorai.exe"; IconFilename: "{app}\Vectorai.exe"

[Run]
Filename: "{sys}\ie4uinit.exe"; Parameters: "-ClearIconCache"; Flags: runhidden
Filename: "{sys}\ie4uinit.exe"; Parameters: "-show"; Flags: runhidden
Filename: "{app}\Vectorai.exe"; Description: "Open Vectorai"; Flags: nowait postinstall

; The background Tides runner, when the person turned it on.
[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: none; ValueName: "Vectorai Tides"; Flags: dontcreatekey uninsdeletevalue

[UninstallRun]
Filename: "{sys}\schtasks.exe"; Parameters: "/Delete /F /TN ""Vectorai Tides"""; Flags: runhidden; RunOnceId: "VouyTides"

; Old copies that the updater renamed out of the way.
[UninstallDelete]
Type: files; Name: "{app}\Vectorai.exe.old-*"
