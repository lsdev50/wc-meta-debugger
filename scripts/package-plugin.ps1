$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$pluginSlug = 'wc-meta-debugger'
$distDir = Join-Path $root 'dist'
$stagingDir = Join-Path $distDir $pluginSlug
$zipPath = Join-Path $distDir ($pluginSlug + '.zip')

if (-not (Test-Path -LiteralPath $distDir)) {
	New-Item -ItemType Directory -Path $distDir | Out-Null
}

if (Test-Path -LiteralPath $stagingDir) {
	Remove-Item -LiteralPath $stagingDir -Recurse -Force
}

if (Test-Path -LiteralPath $zipPath) {
	Remove-Item -LiteralPath $zipPath -Force
}

New-Item -ItemType Directory -Path $stagingDir | Out-Null

$includePaths = @(
	'assets',
	'includes',
	'languages',
	'README.md',
	'wc-meta-debugger.php'
)

foreach ($relativePath in $includePaths) {
	$source = Join-Path $root $relativePath
	$destination = Join-Path $stagingDir $relativePath

	if (Test-Path -LiteralPath $source) {
		Copy-Item -LiteralPath $source -Destination $destination -Recurse -Force
	}
}

Compress-Archive -Path (Join-Path $distDir $pluginSlug) -DestinationPath $zipPath -Force
Write-Host "Created package: $zipPath"
