Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "     NISPA-OCR - Avvio assistito" -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "[1/3] Verifica dello stato di Docker..." -ForegroundColor Yellow
docker info > $null 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host " ERRORE: Docker Desktop non è in esecuzione!" -ForegroundColor Red
    Write-Host " Per favore, avvia Docker Desktop dal menu Start e riprova." -ForegroundColor White
    Write-Host ""
    Read-Host "Premi Invio per uscire"
    exit 1
}
Write-Host " OK: Docker è in esecuzione.`n" -ForegroundColor Green


Write-Host "[2/3] Ricerca della GPU ottimale..." -ForegroundColor Yellow
try {
    $gpus = nvidia-smi --query-gpu=index,memory.total,name --format=csv,noheader,nounits
    $bestGpuIndex = 0
    $maxMemory = 0
    $bestGpuName = ""
    
    foreach ($gpu in $gpus) {
        $parts = $gpu -split ", "
        if ($parts.Length -ge 3) {
            $index = [int]$parts[0]
            $memory = [int]$parts[1]
            $name = $parts[2]
            
            Write-Host "  - Trovata GPU $index: $name ($memory MB di VRAM)"
            
            if ($memory -gt $maxMemory) {
                $maxMemory = $memory
                $bestGpuIndex = $index
                $bestGpuName = $name
            }
        }
    }
    
    Write-Host " OK: Selezionata GPU $bestGpuIndex ($bestGpuName) perché ha più memoria.`n" -ForegroundColor Green
    
    # Aggiorna il file .env
    $envFile = ".env"
    if (-not (Test-Path $envFile)) {
        Copy-Item ".env.example" $envFile
    }
    
    $content = Get-Content $envFile
    $newContent = $content -replace "^NVIDIA_VISIBLE_DEVICES=.*", ("NVIDIA_VISIBLE_DEVICES=" + $bestGpuIndex)
    
    if (-not ($newContent -match "^NVIDIA_VISIBLE_DEVICES=")) {
        $newContent += "NVIDIA_VISIBLE_DEVICES=" + $bestGpuIndex
    }
    
    Set-Content -Path $envFile -Value $newContent
    
} catch {
    Write-Host " ATTENZIONE: Impossibile controllare le GPU con nvidia-smi." -ForegroundColor Yellow
    Write-Host " Assicurati di avere i driver NVIDIA installati correttamente.`n" -ForegroundColor Yellow
}


Write-Host "[3/3] Avvio dei container in corso..." -ForegroundColor Yellow
docker compose up -d

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n=============================================" -ForegroundColor Cyan
    Write-Host "   Progetto avviato con successo!" -ForegroundColor Green
    Write-Host "   Apri il browser all'indirizzo:" -ForegroundColor White
    Write-Host "   http://localhost:3000" -ForegroundColor Cyan
    Write-Host "=============================================" -ForegroundColor Cyan
} else {
    Write-Host "`n ERRORE: Si è verificato un problema durante l'avvio di Docker Compose." -ForegroundColor Red
}

Write-Host ""
Read-Host "Premi Invio per chiudere"
