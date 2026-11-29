Set-Location $PSScriptRoot
$report = Join-Path $PSScriptRoot 'test-output.txt'
Set-Content $report ''
function Log($text) { Add-Content $report $text; Write-Host $text }

if (Test-Path data) { Remove-Item data -Recurse -Force }

$server = Start-Process node -ArgumentList 'server.js' -PassThru -WindowStyle Hidden `
    -RedirectStandardOutput server.out.log -RedirectStandardError server.err.log
Start-Sleep -Seconds 3

Log "== server.out.log =="
Log (Get-Content server.out.log -Raw)
Log "== server.err.log =="
Log (Get-Content server.err.log -Raw)

$tests = @(
    @{ Title = 'GET /';                      Args = @('-i', '-s', 'http://localhost:3000/') },
    @{ Title = 'POST valid.json (201)';      Args = @('-i', '-s', '-X', 'POST', 'http://localhost:3000/api/contact', '-H', 'Content-Type: application/json', '--data-binary', '@tests/valid.json') },
    @{ Title = 'POST invalid-email (400)';   Args = @('-i', '-s', '-X', 'POST', 'http://localhost:3000/api/contact', '-H', 'Content-Type: application/json', '--data-binary', '@tests/invalid-email.json') },
    @{ Title = 'POST invalid-phone (400)';   Args = @('-i', '-s', '-X', 'POST', 'http://localhost:3000/api/contact', '-H', 'Content-Type: application/json', '--data-binary', '@tests/invalid-phone.json') },
    @{ Title = 'GET /data/feedback.jsonl (404)'; Args = @('-i', '-s', 'http://localhost:3000/data/feedback.jsonl') }
)

foreach ($t in $tests) {
    Log ""
    Log "== $($t.Title) =="
    Log ((& curl.exe @($t.Args)) -join "`n")
}

Log ""
Log "== data/feedback.jsonl =="
if (Test-Path data\feedback.jsonl) { Log (Get-Content data\feedback.jsonl -Raw) } else { Log 'FILE NOT FOUND' }

Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
Write-Host "`nГотово. Результат збережено у test-output.txt"
