# One-click PowerShell deploy script for RTC GateOS -> GitHub
$ErrorActionPreference = "Stop"

$RepoUrl = "https://github.com/youssef-m-zayed/resala-rtc-gateos.git"

Write-Host ">>> Initializing Git repository for RTC GateOS..." -ForegroundColor Cyan
if (-not (Test-Path ".git")) {
    git init
    git branch -M main
}

$remotes = git remote
if ($remotes -notcontains "origin") {
    git remote add origin $RepoUrl
} else {
    git remote set-url origin $RepoUrl
}

Write-Host ">>> Staging and committing all files..." -ForegroundColor Cyan
git add -A
git commit -m "feat: deploy RTC GateOS platform with PWA, Apps Script & v4 blueprint" 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "No new changes to commit." -ForegroundColor Yellow
}

Write-Host ">>> Pushing to $RepoUrl (main)..." -ForegroundColor Green
git push -u origin main --force

Write-Host "`nDONE! Now enable Pages at: https://github.com/youssef-m-zayed/resala-rtc-gateos/settings/pages" -ForegroundColor Green
Write-Host "Select: Source = Deploy from a branch | Branch = main | Folder = / (root)" -ForegroundColor Yellow
