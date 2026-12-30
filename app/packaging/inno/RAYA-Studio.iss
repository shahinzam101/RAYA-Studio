; RAYA Studio — Inno Setup 6 Installer Script
; Note: Compile with ISCC.exe packaging\inno\RAYA-Studio.iss on a machine with Inno Setup 6 installed.

#define AppName "RAYA Studio"
#define AppVersion "0.19.2"
#define AppPublisher "RAYA Studio"
#define AppURL "http://127.0.0.1:18765"
#define AppExeName "RAYA-Studio.exe"
#define SourceDir "..\..\dist\RAYA-Desktop"

[Setup]
AppId={{8F4C7A92-3E6D-4B18-92A1-4F7D0E2B6C51}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={localappdata}\Programs\{#AppName}
DefaultGroupName={#AppName}
PrivilegesRequired=lowest

ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\..\dist\installer
OutputBaseFilename=RAYA-Studio-Setup-{#AppVersion}-x64
SetupIconFile=..\..\build\windows\raya.ico
UninstallDisplayIcon={app}\{#AppExeName}
Compression=lzma2/normal
SolidCompression=yes
WizardStyle=modern
DisableProgramGroupPage=yes
ChangesAssociations=yes
CloseApplications=no
RestartApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "associateproj"; Description: "Associate .rayaproj project files with {#AppName}"; GroupDescription: "File associations:"

[Files]
Source: "{#SourceDir}\{#AppExeName}"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#SourceDir}\README.md"; DestDir: "{app}"; Flags: ignoreversion skipifsourcedoesntexist
Source: "{#SourceDir}\README-FA.txt"; DestDir: "{app}"; Flags: ignoreversion skipifsourcedoesntexist
Source: "{#SourceDir}\CHANGELOG.md"; DestDir: "{app}"; Flags: ignoreversion skipifsourcedoesntexist
Source: "{#SourceDir}\licenses\*"; DestDir: "{app}\licenses"; Flags: ignoreversion recursesubdirs createallsubdirs skipifsourcedoesntexist
Source: "{#SourceDir}\examples\config.sample.json"; DestDir: "{app}\examples"; Flags: ignoreversion recursesubdirs createallsubdirs skipifsourcedoesntexist


Source: "..\..\..\docs\images\*.png"; DestDir: "{app}\docs\images"; Flags: ignoreversion
Source: "..\..\..\docs\brand\*.png"; DestDir: "{app}\docs\brand"; Flags: ignoreversion
Source: "..\..\..\docs\brand\raya-symbol.svg"; DestDir: "{app}\docs\brand"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExeName}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; Tasks: desktopicon

[Registry]
Root: HKA; Subkey: "Software\Classes\.rayaproj"; ValueType: string; ValueName: ""; ValueData: "RAYAStudio.Project"; Flags: uninsdeletevalue; Tasks: associateproj
Root: HKA; Subkey: "Software\Classes\RAYAStudio.Project"; ValueType: string; ValueName: ""; ValueData: "RAYA Studio Project"; Flags: uninsdeletekey; Tasks: associateproj
Root: HKA; Subkey: "Software\Classes\RAYAStudio.Project\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\{#AppExeName},0"; Tasks: associateproj
Root: HKA; Subkey: "Software\Classes\RAYAStudio.Project\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#AppExeName}"" ""%1"""; Tasks: associateproj

[Run]
Filename: "{app}\{#AppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(AppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[Code]
const
  WebView2ClientKey = 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
  WebView2ClientKey64 = 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
  WebView2UserKey = 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function IsWebView2Installed(): Boolean;
var
  Ver: String;
begin
  Result :=
    (RegQueryStringValue(HKLM, WebView2ClientKey, 'pv', Ver) and (Ver <> '') and (Ver <> '0.0.0.0')) or
    (RegQueryStringValue(HKLM, WebView2ClientKey64, 'pv', Ver) and (Ver <> '') and (Ver <> '0.0.0.0')) or
    (RegQueryStringValue(HKCU, WebView2UserKey, 'pv', Ver) and (Ver <> '') and (Ver <> '0.0.0.0'));
end;

function InitializeSetup(): Boolean;
begin
  Result := True;
  if not WizardSilent and not IsWebView2Installed() then
  begin
    MsgBox(
      'Microsoft Edge WebView2 Runtime was not detected on this computer.' + #13#10 + #13#10 +
      'RAYA Studio requires WebView2 Runtime to display the desktop window. ' +
      'Installation will continue cleanly, and you can install the Evergreen WebView2 Runtime offline or from Microsoft later.',
      mbInformation,
      MB_OK
    );
  end;
end;

