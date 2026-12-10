$ErrorActionPreference = 'Stop'

# 백엔드 .env.properties의 STOCK_API_ACCESS_TOKEN(DPAPI 암호문)을 현재 Windows 계정으로 풀어
# Vite 개발 서버 프로세스의 환경변수로만 넘깁니다. 개발 서버의 /api 프록시가 요청마다 토큰을 붙이므로
# 브라우저·화면 코드·번들에는 토큰이 들어가지 않습니다. 값은 화면이나 로그에 출력하지 않습니다.
$envFile = Join-Path $PSScriptRoot '..\stock_be\.env.properties'
if (-not (Test-Path -LiteralPath $envFile)) {
    throw '..\stock_be\.env.properties 파일이 없습니다. 백엔드 설정을 먼저 만드세요.'
}

$storedValue = $null
foreach ($line in [System.IO.File]::ReadAllLines($envFile)) {
    if ($line -match '^\s*STOCK_API_ACCESS_TOKEN\s*=(.*)$') { $storedValue = $Matches[1].Trim() }
}
if ([string]::IsNullOrWhiteSpace($storedValue)) {
    throw 'STOCK_API_ACCESS_TOKEN 설정이 없습니다. 백엔드 .env.properties에 추가하고 protect-local-secrets.ps1로 암호화하세요.'
}
if (-not $storedValue.StartsWith('DPAPI:', [System.StringComparison]::Ordinal)) {
    throw 'STOCK_API_ACCESS_TOKEN이 암호화되어 있지 않습니다. 먼저 ..\stock_be\protect-local-secrets.ps1을 실행하세요.'
}

$secureValue = $null
$previousToken = [System.Environment]::GetEnvironmentVariable('STOCK_API_ACCESS_TOKEN', 'Process')
try {
    try {
        $secureValue = ConvertTo-SecureString -String $storedValue.Substring(6)
        $env:STOCK_API_ACCESS_TOKEN = (New-Object System.Net.NetworkCredential('', $secureValue)).Password
    }
    catch {
        throw 'STOCK_API_ACCESS_TOKEN 복호화에 실패했습니다. 암호화할 때 사용한 Windows 계정에서 실행하세요.'
    }
    Push-Location $PSScriptRoot
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    & npm run dev
}
finally {
    if ($null -ne $secureValue) { $secureValue.Dispose() }
    if ($null -eq $previousToken) { Remove-Item Env:STOCK_API_ACCESS_TOKEN -ErrorAction SilentlyContinue }
    else { $env:STOCK_API_ACCESS_TOKEN = $previousToken }
    Pop-Location -ErrorAction SilentlyContinue
}
