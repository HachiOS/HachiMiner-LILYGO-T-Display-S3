# HachiMiner Windows installer preview; no elevated privileges needed.
# Downloads exact, hash-pinned upstream tools and firmware. No automatic erase.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$ProgressPreference = 'SilentlyContinue'
$env:NO_COLOR = '1'
$env:TERM = 'dumb'
$version = 'v0.1.0-beta.1'
$fwName = 'HachiOS-S3-v0.1.0-beta.1-firmware-STAGED.zip'
$fwHash = 'd45e2438b4440b38828e34b18bfdc4a8f8e914f7c8eb83f55317eee67ea69691'
$toolName = 'esptool-v5.3.0-windows-amd64.zip'
$toolHash = 'c86e30586e559f0ae5b41a828f21b4c69a7fc11a194e09391f5a2e31952b2471'
$parts = @(
    @{Name='bootloader.bin'; Offset='0x0'; Size=20208; Hash='12c9a10fef2d95a3f6d74dc6089fa8fedc51a77a487be834c9207b8c687b8761'},
    @{Name='partitions.bin'; Offset='0x8000'; Size=3072; Hash='bd0f7954aca2ef7d925ee21aaa1f3dc8822d1d6ce5cbbd26a135e5886bfff6ce'},
    @{Name='boot_app0.bin'; Offset='0xE000'; Size=8192; Hash='f94c5d786a7a8fab06ac5d10e33bf37711a6697636dc037559ea19cc410a17f0'},
    @{Name='firmware.bin'; Offset='0x10000'; Size=1093792; Hash='a5ec15741a6254dd6be18833e50b879df85227189a5f1805ee5eabeb97261c83'}
)
function Say([string]$Message) { Write-Host $Message -ForegroundColor Green }
function RequireHash([string]$Path,[string]$Expected) {
    if ((Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -ne $Expected) {
        throw "SHA-256 mismatch: $Path. No installation permitted."
    }
}
function GetVerified([string]$Url,[string]$Path,[string]$Hash) {
    if (-not (Test-Path -LiteralPath $Path)) {
        Say "Downloading $([IO.Path]::GetFileName($Path)) ..."
        $tmp = "$Path.partial"
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $tmp
            RequireHash $tmp $Hash
            Move-Item -LiteralPath $tmp -Destination $Path -Force
        } finally {
            if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Force }
        }
    }
    RequireHash $Path $Hash
}
function RunTool([string]$Exe,[string[]]$Arguments) {
    $previous = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $lines = @(& $Exe @Arguments 2>&1 | ForEach-Object {
            $line = $_.ToString()
            Write-Host $line
            Add-Content -LiteralPath $script:log -Value $line
            $line
        })
        $exit = $LASTEXITCODE
    } finally { $ErrorActionPreference = $previous }
    if ($exit -ne 0) { throw "Espressif tool failed (exit $exit). See the log." }
    return ($lines -join [Environment]::NewLine)
}
function Probe([string]$Port) {
    $info = RunTool $script:esp @('--chip','esp32s3','--port',$Port,'--baud','115200','--after','no-reset','flash-id')
    if ($info -notmatch '(?i)Detected flash size:\s*16\s*MB\b') { throw 'Required 16 MB flash not confirmed.' }
    if ($info -notmatch '(?i)Embedded PSRAM\s+8\s*MB\b') { throw 'Required 8 MB embedded PSRAM not confirmed.' }
    if ($info -notmatch '(?im)\bMAC:\s*([0-9a-f]{2}(?::[0-9a-f]{2}){5})\b') { throw 'Could not identify the device MAC.' }
    $mac = $Matches[1].ToLowerInvariant()
    $sec = RunTool $script:esp @('--chip','esp32s3','--port',$Port,'--baud','115200','--no-stub','--after','no-reset','get-security-info')
    if ($sec -notmatch '(?im)^\s*Secure Boot:\s*Disabled\s*$' -or $sec -notmatch '(?im)^\s*Flash Encryption:\s*Disabled\s*$') {
        throw 'Security state not supported or not confirmed.'
    }
    $fuses = RunTool $script:fuse @('--chip','esp32s3','--port',$Port,'summary')
    if ($fuses -notmatch '(?im)SECURE_VERSION[\s\S]{0,240}=\s*0\s+R[/ -]') {
        throw 'Anti-rollback secure version 0 not confirmed.'
    }
    return $mac
}
try {
    Clear-Host
    Say 'HACHI / HachiMiner S3 Windows installer - DEVELOPMENT PREVIEW'
    Write-Host "Firmware $version | ESP32-S3 | 16 MB flash / 8 MB PSRAM"
    Write-Host 'Only the standard LILYGO T-Display-S3 is supported. Other boards may have identical chips.'
    Write-Host 'Experimental firmware; source/licensing and final release validation are pending.'
    if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64') { throw 'This preview supports x64 Windows only.' }
    if ((Read-Host 'Confirm you have the correct spare LILYGO T-Display-S3. Type YES') -cne 'YES') { throw 'Cancelled.' }
    $root = Join-Path $env:LOCALAPPDATA 'HachiMiner\Installer'
    $cache = Join-Path $root 'Downloads'
    $run = Join-Path $root ('Runs\' + [Guid]::NewGuid().ToString())
    New-Item -ItemType Directory -Path $cache,$run -Force | Out-Null
    $script:log = Join-Path $run 'install.log'
    Say "Local log: $script:log"
    $fw = Join-Path $cache $fwName
    $tool = Join-Path $cache $toolName
    GetVerified "https://github.com/HachiOS/HachiOS-LILYGO-T-Display-S3/releases/download/$version/$fwName" $fw $fwHash
    GetVerified "https://github.com/espressif/esptool/releases/download/v5.3.0/$toolName" $tool $toolHash
    $fwDir = Join-Path $run 'firmware'
    $toolDir = Join-Path $run 'tools'
    Expand-Archive -LiteralPath $fw -DestinationPath $fwDir
    Expand-Archive -LiteralPath $tool -DestinationPath $toolDir
    $espFiles = @(Get-ChildItem -LiteralPath $toolDir -Recurse -File -Filter 'esptool.exe')
    $fuseFiles = @(Get-ChildItem -LiteralPath $toolDir -Recurse -File -Filter 'espefuse.exe')
    if ($espFiles.Count -ne 1 -or $fuseFiles.Count -ne 1) { throw 'Unexpected upstream executable layout.' }
    $script:esp = $espFiles[0].FullName
    $script:fuse = $fuseFiles[0].FullName
    foreach ($part in $parts) {
        $file = Join-Path $fwDir $part.Name
        if ((Get-Item -LiteralPath $file).Length -ne $part.Size) { throw "Unexpected file size: $file" }
        RequireHash $file $part.Hash
    }
    Say 'Firmware and tool checksums verified.'
    Write-Host 'Disconnect other ESP devices. Close serial monitors and connect the spare S3 using a USB data cable.'
    Read-Host 'Press Enter when connected' | Out-Null
    $ports = @([IO.Ports.SerialPort]::GetPortNames() | Sort-Object)
    if ($ports.Count -eq 0) { throw 'No COM ports found. Check USB cable/drivers or enter bootloader mode.' }
    for ($i=0; $i -lt $ports.Count; $i++) { Write-Host "$($i+1). $($ports[$i])" }
    if ($ports.Count -eq 1) { $port = $ports[0]; Say "Detected $port" }
    else {
        $number = 0
        if (-not [int]::TryParse((Read-Host 'Enter the number of your spare S3 port'),[ref]$number) -or $number -lt 1 -or $number -gt $ports.Count) { throw 'Invalid port selection.' }
        $port = $ports[$number-1]
    }
    $mac = Probe $port
    Say "Compatible chip, flash, PSRAM and security state confirmed. Device $mac on $port."
    Write-Host 'A full backup is recommended. It can contain private Wi-Fi settings; keep it local.'
    $backup = Read-Host 'Back up and verify the original flash? [Y/n]'
    if ($backup -notmatch '^(?i:n|no)$') {
        $b1 = Join-Path $run 'original-flash.bin'
        $b2 = Join-Path $run 'original-flash-verification.bin'
        foreach ($dest in @($b1,$b2)) {
            $null = RunTool $script:esp @('--chip','esp32s3','--port',$port,'--baud','460800','--after','no-reset','read-flash','0x0','0x1000000',$dest)
            if ((Get-Item -LiteralPath $dest).Length -ne 16777216) { throw 'Backup length mismatch.' }
        }
        $hash = (Get-FileHash -LiteralPath $b1 -Algorithm SHA256).Hash
        RequireHash $b2 $hash
        Set-Content -LiteralPath (Join-Path $run 'original-flash.sha256.txt') -Value "$hash  original-flash.bin"
        Remove-Item -LiteralPath $b2
        Say "Backup verified: $b1"
    } else {
        if ((Read-Host 'No rollback image will exist. Type SKIP BACKUP to accept') -cne 'SKIP BACKUP') { throw 'Cancelled.' }
    }
    Write-Host 'This will overwrite the bootloader, partitions, OTA selector and application. No full-chip erase will be performed.'
    if ((Read-Host "Type INSTALL to flash device $mac on $port") -cne 'INSTALL') { throw 'Cancelled.' }
    if ((Probe $port) -ne $mac) { throw 'Device identity changed. Installation blocked.' }
    $args = @('--chip','esp32s3','--port',$port,'--baud','460800','--after','hard-reset','write-flash','--flash-mode','keep','--flash-freq','keep','--flash-size','keep')
    foreach ($part in $parts) {
        $file = Join-Path $fwDir $part.Name
        RequireHash $file $part.Hash
        $args += @($part.Offset,$file)
    }
    $null = RunTool $script:esp $args
    Say 'Flash command completed successfully. This does not prove that firmware has booted.'
    Write-Host 'Unplug and reconnect without holding BOOT. Look for the HachiOS screen (legacy branding in this pinned beta).'
    Write-Host 'On first boot, join the HACHI-MOCHI-* Wi-Fi network and open http://192.168.4.1/ if shown.'
    Write-Host 'Use a public Bitcoin receiving address, never a wallet seed phrase.'
    Say "Installation log: $script:log"
    exit 0
} catch {
    Write-Host "STOPPED: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Do not erase the device to troubleshoot. Check the cable, port and bootloader mode. If it is in download mode, unplug and reconnect normally.'
    exit 1
}
