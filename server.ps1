# =============================================================================
# VSTEP & English MindMap Studio — Local Web, AI & KittenTTS Proxy Server (server.ps1)
# - Serves static files from the project root
# - Auto-starts local KittenTTS server (tts_server.py) and proxies /api/tts/*
# - Provides /api/ai/status and keeps API keys strictly on the server
# =============================================================================
param(
  [int]$Port = 8090,
  [int]$TtsPort = 8091,
  [string]$TtsModel = '',
  [switch]$InstallTtsDeps,
  [switch]$SkipTts
)

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path

function Find-PythonExecutable {
  param([string]$ProjectRoot)

  $candidates = @(
    (Join-Path $ProjectRoot '.venv\Scripts\python.exe'),
    (Join-Path $ProjectRoot 'venv\Scripts\python.exe')
  )
  if (-not [string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)) {
    $candidates += (Join-Path $env:LOCALAPPDATA 'Python\bin\python.exe')
  }

  foreach ($cand in $candidates) {
    if (Test-Path $cand) {
      return $cand
    }
  }

  $pyCmd = Get-Command python -ErrorAction SilentlyContinue
  if ($pyCmd -and $pyCmd.Source -and ($pyCmd.Source -notlike '*\WindowsApps\python.exe')) {
    return $pyCmd.Source
  }

  $pyLauncher = Get-Command py -ErrorAction SilentlyContinue
  if ($pyLauncher -and $pyLauncher.Source) {
    return $pyLauncher.Source
  }

  return $null
}

$ttsProcess = $null
if (-not $SkipTts) {
  $ttsScript = Join-Path $RootDir 'tts_server.py'
  $pythonExe = Find-PythonExecutable -ProjectRoot $RootDir
  if (-not (Test-Path $ttsScript)) {
    Write-Warning "tts_server.py not found at $ttsScript; KittenTTS will not auto-start."
  } elseif (-not $pythonExe) {
    Write-Warning 'Python executable not found; KittenTTS will not auto-start (browser TTS fallback remains active).'
  } else {
    if ($InstallTtsDeps) {
      $reqFile = Join-Path $RootDir 'requirements-tts.txt'
      if (Test-Path $reqFile) {
        Write-Host "Installing KittenTTS dependencies from $reqFile..."
        & $pythonExe -m pip install -r $reqFile
      }
    }

    $ttsArgs = @($ttsScript, '--host', '127.0.0.1', '--port', $TtsPort)
    if (-not [string]::IsNullOrWhiteSpace($TtsModel)) {
      $ttsArgs += @('--model', $TtsModel)
    }

    try {
      $ttsProcess = Start-Process -FilePath $pythonExe -ArgumentList $ttsArgs -WorkingDirectory $RootDir -NoNewWindow -PassThru
      Write-Host "KittenTTS server starting on http://127.0.0.1:$TtsPort (PID: $($ttsProcess.Id))"
    } catch {
      Write-Warning "Failed to start KittenTTS server: $($_.Exception.Message)"
      $ttsProcess = $null
    }
  }
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()
Write-Host "VSTEP MindMap Server listening on http://localhost:$Port"

$mimeMap = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.png'  = 'image/png'
  '.svg'  = 'image/svg+xml'
  '.pdf'  = 'application/pdf'
}

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    $stream = $client.GetStream()
    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::UTF8)

    $requestLine = $reader.ReadLine()
    if ([string]::IsNullOrEmpty($requestLine)) {
      $client.Close()
      continue
    }

    $parts = $requestLine -split ' '
    $method = $parts[0]
    $rawUrl = $parts[1]
    $urlPath = ($rawUrl -split '\?')[0]

    $contentLength = 0
    while ($true) {
      $headerLine = $reader.ReadLine()
      if ([string]::IsNullOrEmpty($headerLine)) { break }
      if ($headerLine -match '^Content-Length:\s*(\d+)') {
        $contentLength = [int]$matches[1]
      }
    }

    $reqBodyText = ''
    if ($contentLength -gt 0) {
      $charBuf = New-Object char[] $contentLength
      $readTotal = 0
      while ($readTotal -lt $contentLength) {
        $n = $reader.Read($charBuf, $readTotal, $contentLength - $readTotal)
        if ($n -le 0) { break }
        $readTotal += $n
      }
      $reqBodyText = -join $charBuf[0..($readTotal - 1)]
    }

    $statusCode = '200 OK'
    $contentType = 'text/plain; charset=utf-8'
    $bodyBytes = [byte[]]@()

    if ($urlPath -eq '/api/tts/status' -or $urlPath -eq '/api/tts/speak') {
      $ttsTarget = "http://127.0.0.1:$TtsPort$urlPath"
      try {
        $webClient = New-Object System.Net.WebClient
        $webClient.Encoding = [System.Text.Encoding]::UTF8
        if ($method -eq 'POST') {
          $webClient.Headers.Add('Content-Type', 'application/json; charset=utf-8')
          $reqBytes = [System.Text.Encoding]::UTF8.GetBytes($reqBodyText)
          $bodyBytes = $webClient.UploadData($ttsTarget, 'POST', $reqBytes)
          $respCt = $webClient.ResponseHeaders['Content-Type']
          $contentType = if ($respCt) { $respCt } else { 'audio/wav' }
        } else {
          $bodyBytes = $webClient.DownloadData($ttsTarget)
          $respCt = $webClient.ResponseHeaders['Content-Type']
          $contentType = if ($respCt) { $respCt } else { 'application/json; charset=utf-8' }
        }
      } catch {
        $contentType = 'application/json; charset=utf-8'
        if ($urlPath -eq '/api/tts/status') {
          $errJson = @{
            available = $false
            engine    = 'KittenTTS'
            error     = "KittenTTS server not running on http://127.0.0.1:$TtsPort"
          } | ConvertTo-Json -Compress
          $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($errJson)
        } else {
          $statusCode = '503 Service Unavailable'
          $errJson = @{
            error = "KittenTTS server not running on http://127.0.0.1:$TtsPort"
          } | ConvertTo-Json -Compress
          $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($errJson)
        }
      }
    } elseif ($urlPath -eq '/api/ai/status') {
      $hasGemini = -not [string]::IsNullOrWhiteSpace($env:GEMINI_API_KEY)
      $hasOpenAi = -not [string]::IsNullOrWhiteSpace($env:OPENAI_API_KEY)
      $provider = if ($hasGemini) { 'Gemini (Server Proxy)' } elseif ($hasOpenAi) { 'OpenAI (Server Proxy)' } else { $null }
      $avail = ($hasGemini -or $hasOpenAi)
      $json = @{
        available = $avail
        provider  = $provider
      } | ConvertTo-Json -Compress
      $contentType = 'application/json; charset=utf-8'
      $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    } else {
      if ($urlPath -eq '/') { $urlPath = '/index.html' }
      $cleanRel = $urlPath.TrimStart('/').Replace('/', '\')
      $fullPath = Join-Path $RootDir $cleanRel

      if ((Test-Path $fullPath) -and -not (Get-Item $fullPath).PSIsContainer) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLower()
        $contentType = if ($mimeMap.ContainsKey($ext)) { $mimeMap[$ext] } else { 'application/octet-stream' }
        $bodyBytes = [System.IO.File]::ReadAllBytes($fullPath)
      } else {
        $statusCode = '404 Not Found'
        $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $urlPath")
      }
    }

    $headerStr = "HTTP/1.1 $statusCode`r`nContent-Type: $contentType`r`nContent-Length: $($bodyBytes.Length)`r`nConnection: close`r`nCache-Control: no-cache`r`n`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerStr)
    $stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($bodyBytes.Length -gt 0) {
      $stream.Write($bodyBytes, 0, $bodyBytes.Length)
    }
    $stream.Flush()
    $client.Close()
  }
} finally {
  $listener.Stop()
  if ($ttsProcess -and -not $ttsProcess.HasExited) {
    Stop-Process -Id $ttsProcess.Id -Force -ErrorAction SilentlyContinue
  }
}
