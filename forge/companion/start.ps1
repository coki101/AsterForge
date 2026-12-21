$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$python = Join-Path (Split-Path $root) '.local-ai\Scripts\python.exe'
if (!(Test-Path -LiteralPath $python)) {
    $python = Join-Path $root '.venv\Scripts\python.exe'
}
if (!(Test-Path -LiteralPath $python)) {
    throw 'Install the OpenHands SDK in .venv first. See forge/companion/README.md.'
}
$env:OLLAMA_HOST = '127.0.0.1:11449'
$env:FORGE_OLLAMA_PORT = '11449'
$env:OLLAMA_CONTEXT_LENGTH = '16384'
$env:OLLAMA_NUM_PARALLEL = '1'
$env:OLLAMA_NO_CLOUD = '1'
$ollama = Get-Command ollama.exe -ErrorAction Stop
$process = Start-Process -FilePath $ollama.Source -ArgumentList 'serve' -WindowStyle Hidden -PassThru
try {
    for ($i=0; $i -lt 60; $i++) {
        if ($process.HasExited) { throw 'Ollama did not start. Check port 11449.' }
        try {
            $models = Invoke-RestMethod -Uri 'http://127.0.0.1:11449/api/tags' -TimeoutSec 2
            break
        } catch { Start-Sleep -Seconds 1 }
    }
    if ($models.models.name -notcontains 'qwen2.5:3b') { throw 'Missing local model qwen2.5:3b.' }
    Write-Output 'Local OpenHands on 127.0.0.1:4189. Keep this terminal open. Ctrl+C to stop.'
    & $python -I (Join-Path $PSScriptRoot 'server.py')
} finally {
    if (!$process.HasExited) { Stop-Process -InputObject $process }
}
