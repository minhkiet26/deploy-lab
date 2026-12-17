#requires -Version 7.2
<#
.SYNOPSIS
  Diễn tập sự cố trên một project Compose RIÊNG tên "ondo-drill". Không đụng lab "ondo-lab" của Lab 1.

.DESCRIPTION
  Mỗi lần chạy -Chang N: xóa môi trường diễn tập cũ, dựng Ondo-Shop sạch (migrate, admin, seed,
  thêm một sản phẩm "mốc"), rồi CÀI MỘT LỖI chọn ngẫu nhiên trong các ca của chặng đó.
  Script chỉ in triệu chứng khách thấy. Bạn tự tìm nguyên nhân, sửa, rồi chạy -Check.

  Thư mục làm việc: drills/su-co/  (compose.yaml, proxy.conf, .env của môi trường diễn tập)
  Trang đầy đủ: http://localhost:18000 · API trực tiếp: http://127.0.0.1:18080
  Mạng 172.30.72.0/24 · volume ondo-drill_pgdata, ondo-drill_dpkeys

  Muốn thử sức thật: đừng đọc file này và compose.drill.yaml trước khi xong (chúng chứa đáp án),
  hoặc nhờ người thứ hai chạy giúp với -Ca.

.EXAMPLE
  ./drills/drill.ps1 -Chang 1            # lỗi ngẫu nhiên của Chặng 1
  ./drills/drill.ps1 -Chang 1 -Ca 4      # người thứ hai chọn đích danh ca 4
  ./drills/drill.ps1 -Chang 1 -Ca 1 -BienThe b   # ca có hai biến thể: chọn luôn biến thể
  ./drills/drill.ps1 -Check              # tiêu chí khôi phục: ĐẠT / CHƯA ĐẠT
  ./drills/drill.ps1 -DapAn              # đáp án ca đang diễn tập (chỉ mở khi đã xong)
  ./drills/drill.ps1 -DanhSach           # các ca có thể gặp, theo chặng
  ./drills/drill.ps1 -Reset              # xóa môi trường diễn tập (chỉ project ondo-drill*)
  ./drills/drill.ps1 -Sach               # dựng môi trường diễn tập SẠCH, không cài lỗi (Bài 16 đo tải trên nó)
#>
[CmdletBinding(DefaultParameterSetName = 'DanhSach')]
param(
  [Parameter(ParameterSetName = 'Chang', Mandatory)][ValidateRange(1, 5)][int]$Chang,
  [Parameter(ParameterSetName = 'Chang')][string]$Ca,
  [Parameter(ParameterSetName = 'Chang')][ValidateSet('a', 'b')][string]$BienThe,
  [Parameter(ParameterSetName = 'Check', Mandatory)][switch]$Check,
  [Parameter(ParameterSetName = 'Reset', Mandatory)][switch]$Reset,
  [Parameter(ParameterSetName = 'DapAn', Mandatory)][switch]$DapAn,
  [Parameter(ParameterSetName = 'DanhSach')][switch]$DanhSach,
  [Parameter(ParameterSetName = 'Sach', Mandatory)][switch]$Sach,
  [Parameter(ParameterSetName = 'Chang')][Parameter(ParameterSetName = 'Sach')][switch]$Build
)

$ErrorActionPreference = 'Stop'
$Drills = $PSScriptRoot
$Root = Split-Path $Drills -Parent                 # ondo-shop-mau/
$Ws = Join-Path $Drills 'su-co'                    # thư mục làm việc của học viên
$StateFile = Join-Path $Ws '.dien-tap.json'
$AnswerFile = Join-Path $Ws '.dap-an'
$Projects = @('ondo-drill', 'ondo-drill-moi')      # mọi project mà script này có thể tạo
$Proxy = 'http://localhost:18000'
$Api = 'http://127.0.0.1:18080'
$MarkerName = 'Mốc diễn tập (đừng xóa)'

# ---------------------------------------------------------------- tiện ích
function Say([string]$msg, [string]$color = 'Gray') { Write-Host $msg -ForegroundColor $color }

# Chạy lệnh ngoài (docker...), gom cả stdout lẫn stderr, trả mã thoát. Không ném lỗi.
function Invoke-Native([scriptblock]$Block) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $out = & $Block 2>&1 | ForEach-Object { "$_" } } finally { $ErrorActionPreference = $old }
  [pscustomobject]@{ Code = $LASTEXITCODE; Out = ($out -join "`n") }
}

# Như trên nhưng dừng script nếu lệnh lỗi
function Step([string]$Label, [scriptblock]$Block) {
  Say "  · $Label" DarkGray
  $r = Invoke-Native $Block
  if ($r.Code -ne 0) {
    Say ($r.Out -split "`n" | Select-Object -Last 15 | Out-String) DarkYellow
    throw "Bước '$Label' lỗi (mã $($r.Code))."
  }
  $r
}

# Có dữ liệu từ pipeline (ví dụ nội dung file .sql) thì chuyển vào stdin của docker; function không tự làm việc này
function Dc {
  $cf = Join-Path $Ws 'compose.yaml'
  if ($MyInvocation.ExpectingInput) { $input | docker compose --project-directory $Ws -f $cf @args }
  else { docker compose --project-directory $Ws -f $cf @args }
}
function Psql([string]$Sql) { Dc exec -T db psql -U postgres -d ondo_shop -v ON_ERROR_STOP=1 -tA -c $Sql }

function Read-Text([string]$Path) { [IO.File]::ReadAllText($Path) -replace "`r`n", "`n" }
function Write-Text([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text) }

# Thay chuỗi trong khối của một service (từ "  <tên>:" tới service kế tiếp). Không thấy thì báo lỗi.
function Edit-Service([string]$Service, [string]$Old, [string]$New) {
  $f = Join-Path $Ws 'compose.yaml'; $t = Read-Text $f
  $m = [regex]::Match($t, "(?ms)^  $([regex]::Escape($Service)):\n.*?(?=^  [a-z-]+:\n|^[a-z]+:)")
  if (-not $m.Success -or -not $m.Value.Contains($Old)) { throw "Không tìm thấy '$Old' trong service $Service." }
  Write-Text $f ($t.Substring(0, $m.Index) + $m.Value.Replace($Old, $New) + $t.Substring($m.Index + $m.Length))
}
function Edit-File([string]$Name, [string]$Old, [string]$New) {
  $f = Join-Path $Ws $Name; $t = Read-Text $f
  if (-not $t.Contains($Old)) { throw "Không tìm thấy '$Old' trong $Name." }
  Write-Text $f ($t.Replace($Old, $New))
}
function Set-EnvValue([string]$Key, [string]$Value) {
  $f = Join-Path $Ws '.env'; $t = Read-Text $f
  if ($t -match "(?m)^$Key=") { $t = $t -replace "(?m)^$Key=.*$", "$Key=$Value" } else { $t = $t.TrimEnd("`n") + "`n$Key=$Value`n" }
  Write-Text $f $t
}
function Remove-EnvKey([string]$Key) {
  $f = Join-Path $Ws '.env'; Write-Text $f ((Read-Text $f) -replace "(?m)^$Key=.*\n", '')
}
function New-Secret([int]$Length = 24) { -join ((48..57) + (97..122) | Get-Random -Count $Length | ForEach-Object { [char]$_ }) }

# Gọi HTTP, không bao giờ ném lỗi: trả Status = 0 khi không kết nối được
function Get-Http([string]$Url, [string]$Method = 'GET', $Body = $null, [hashtable]$Headers = @{}, [int]$Timeout = 15) {
  try {
    $p = @{ Uri = $Url; Method = $Method; SkipHttpErrorCheck = $true; TimeoutSec = $Timeout; MaximumRedirection = 0; Headers = $Headers }
    if ($null -ne $Body) { $p.Body = ($Body | ConvertTo-Json -Compress); $p.ContentType = 'application/json' }
    $r = Invoke-WebRequest @p
    [pscustomobject]@{ Status = [int]$r.StatusCode; Type = "$($r.Headers['Content-Type'])"; Body = "$($r.Content)"; Headers = $r.Headers }
  } catch {
    [pscustomobject]@{ Status = 0; Type = ''; Body = $_.Exception.Message; Headers = @{} }
  }
}

function Wait-Ready([int]$Seconds = 60) {
  $until = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $until) { if ((Get-Http "$Api/health/ready" -Timeout 5).Status -eq 200) { return $true }; Start-Sleep 2 }
  $false
}

function Save-State($S) { Write-Text $StateFile ($S | ConvertTo-Json -Depth 5) }
function Get-State { if (Test-Path $StateFile) { Get-Content $StateFile -Raw | ConvertFrom-Json -AsHashtable } }

# ---------------------------------------------------------------- dựng môi trường sạch
function Remove-Drill {
  foreach ($p in $Projects) {
    $null = Invoke-Native { docker compose -p $p --profile tools down -v --remove-orphans }
  }
  # Đang đứng trong su-co (cd vào để sửa) thì Windows không cho xóa thư mục: lùi ra drills/ trước
  if ((Get-Location).Path.StartsWith($Ws, [StringComparison]::OrdinalIgnoreCase)) { Set-Location $Drills }
  [IO.Directory]::SetCurrentDirectory($Drills)
  if (Test-Path $Ws) { Remove-Item $Ws -Recurse -Force }
}

function Initialize-Workspace {
  New-Item -ItemType Directory -Force $Ws | Out-Null
  Write-Text (Join-Path $Ws 'compose.yaml') (Read-Text (Join-Path $Drills 'compose.drill.yaml'))
  Write-Text (Join-Path $Ws 'proxy.conf') (Read-Text (Join-Path $Root 'deploy/lab-proxy.conf'))
  $admin = New-Secret 20
  Write-Text (Join-Path $Ws '.env') @"
# .env của MÔI TRƯỜNG DIỄN TẬP (ondo-drill). Mật khẩu sinh ngẫu nhiên, chỉ dùng ở đây.
POSTGRES_PASSWORD=$(New-Secret)
APP_DB_PASSWORD=$(New-Secret)
ADMIN_EMAIL=admin@drill.test
ADMIN_PASSWORD=$admin
RELEASE_ID=drill-v1
AI_ENABLED=false

"@
  @{ AdminEmail = 'admin@drill.test'; AdminPassword = $admin }
}

function Build-Images {
  foreach ($img in @(@('ondo-shop-api:drill', '-f', 'deploy/Dockerfile', '.'), @('ondo-shop-web:drill', 'frontend'))) {
    $exists = (Invoke-Native { docker image inspect $img[0] }).Code -eq 0
    if ($Build -or -not $exists) {
      Step "build $($img[0]) (lần đầu mất vài phút)" { Push-Location $Root; try { docker build -q -t @img } finally { Pop-Location } } | Out-Null
    }
  }
}

function Get-Checksum([int]$MaxId) {
  $sql = "SELECT md5(string_agg(""Id""||':'||""Name""||':'||""Description""||':'||""Price"", '|' ORDER BY ""Id"")) FROM ""Products"" WHERE ""Id"" <= $MaxId"
  $r = Invoke-Native { Psql $sql }
  if ($r.Code -eq 0) { $r.Out.Trim() } else { $null }
}

# Dựng Ondo-Shop chạy đúng, có dữ liệu mẫu và sản phẩm mốc. Trả về thông tin để -Check so sánh.
function Start-Baseline([switch]$KeepAdminPassword) {
  Step 'db: khởi động, chờ healthy' { Dc up -d --wait db } | Out-Null
  Step 'migrate' { Dc run --rm migrate } | Out-Null
  Step 'tạo admin' { Dc run --rm admin } | Out-Null
  Step 'seed 6 sản phẩm' { Dc run --rm seed } | Out-Null
  Step 'thêm sản phẩm mốc' { Psql "INSERT INTO ""Products"" (""Name"",""Description"",""Price"",""CreatedAt"") VALUES ('$MarkerName','Sản phẩm do script diễn tập thêm, để kiểm dữ liệu còn nguyên',1000,now())" } | Out-Null
  Step 'api, web, proxy' { Dc up -d --wait api web proxy } | Out-Null
  if (-not (Wait-Ready 60)) { throw 'API không ready sau 60 giây ở bước dựng nền.' }
  if (-not $KeepAdminPassword) { Remove-EnvKey 'ADMIN_PASSWORD' }   # như bài học: tạo admin xong thì xóa mật khẩu khỏi .env
  $max = [int](Psql 'SELECT max("Id") FROM "Products"').Trim()
  @{ MaxId = $max; Checksum = (Get-Checksum $max); CoMoc = $true }
}

# ---------------------------------------------------------------- các ca
# Mỗi ca: Chang, Ten, Phut (thời gian gợi ý), Truoc (cài lỗi TRƯỚC khi dựng nền, nếu cần),
# Apply (cài lỗi sau khi dựng nền), TrieuChung, Them (tiêu chí riêng), DapAn (tóm tắt; chi tiết trên trang).
$Cases = [ordered]@{
  '1' = @{
    Chang = 1; Ten = 'Build xong, container không chạy'; Phut = 20
    Apply = {
      param($S)
      $pick = if ($BienThe) { $BienThe } else { @('a', 'b') | Get-Random }
      if ($pick -eq 'a') {
        $S.BienThe = 'a'
        Edit-Service 'api' 'ConnectionStrings__PostgresSql:' 'ConnectionString__PostgresSql:'
      } else {
        $S.BienThe = 'b'
        Edit-Service 'api' "    image: ondo-shop-api:drill`n" "    image: ondo-shop-api:drill`n    entrypoint: [""dotnet"", ""MySystem.Api.dll""]`n"
      }
      Step 'đồng nghiệp "dọn" compose rồi up lại api' { Dc up -d api } | Out-Null
    }
    TrieuChung = 'Đồng nghiệp vừa "dọn lại cho gọn" compose.yaml rồi chạy up. Image build vẫn thành công như hôm qua, nhưng trang http://localhost:18000 không hiện sản phẩm và trình duyệt báo lỗi ở mọi request /api.'
    DapAn = 'Container api khởi động rồi thoát ngay, restart liên tục. Biến thể a: tên biến chuỗi kết nối bị gõ sai (ConnectionString__ thiếu chữ s) nên app ném "Missing ConnectionStrings__PostgresSql." Biến thể b: entrypoint ghi MySystem.Api.dll trong khi file thật là MySystem.API.dll (Linux phân biệt hoa thường). Đọc: docker compose ps (Restarting), docker compose logs api. Sửa compose.yaml rồi docker compose up -d api.'
  }
  '2' = @{
    Chang = 1; Ten = 'Container chạy mà không vào được web'; Phut = 15
    Apply = {
      param($S)
      Edit-Service 'proxy' '"127.0.0.1:18000:80"' '"127.0.0.1:18000:8080"'
      Step 'up lại proxy' { Dc up -d proxy } | Out-Null
    }
    TrieuChung = 'docker compose ps cho thấy cả 4 service đều "Up". Mở http://localhost:18000 thì trình duyệt báo không kết nối được (hoặc trang trắng, "connection reset").'
    DapAn = 'ports của proxy ghi 127.0.0.1:18000:8080, nhưng Nginx trong container nghe cổng 80. Cổng bên phải dấu hai chấm là cổng TRONG container. Docker Desktop vẫn nhận kết nối ở 18000 rồi đóng, nên curl báo "(52) Empty reply from server". Kiểm: docker compose ps (cột PORTS), docker compose exec proxy netstat -tln (Nginx nghe 0.0.0.0:80). Sửa thành :80 rồi up -d proxy.'
  }
  '3' = @{
    Chang = 1; Ten = 'EXPOSE đúng mà không gọi được API'; Phut = 15
    Apply = {
      param($S)
      Edit-Service 'api' "    ports: [""127.0.0.1:18080:8080""]`n" ''
      Step 'up lại api' { Dc up -d api } | Out-Null
    }
    TrieuChung = 'Trang http://localhost:18000 vẫn bán hàng bình thường. Nhưng script kiểm tra trên máy gọi thẳng API ở http://127.0.0.1:18080/health/ready thì báo không kết nối được. Dockerfile vẫn có EXPOSE 8080.'
    DapAn = 'Service api không còn dòng ports, nên không có cổng nào trên máy trỏ vào container. EXPOSE chỉ là ghi chú, không mở cổng. Proxy vẫn tới được api qua mạng Compose (api:8080), nên khách không thấy lỗi. Thêm lại ports: ["127.0.0.1:18080:8080"] rồi up -d api. Kiểm bằng docker compose ps (cột PORTS) hoặc docker port.'
  }
  '4' = @{
    Chang = 1; Ten = 'API không tới được database'; Phut = 20
    Apply = {
      param($S)
      Edit-Service 'api' 'Host=db;' 'Host=localhost;'
      Step 'up lại api' { Dc up -d api } | Out-Null
    }
    TrieuChung = 'Sau khi "chuẩn hóa" chuỗi kết nối cho giống lúc chạy dotnet run trên máy, shop không hiện sản phẩm. /health/live vẫn 200.'
    DapAn = 'Chuỗi kết nối của api ghi Host=localhost. Trong container, localhost là chính container api, không có PostgreSQL. /health/ready trả 503, log có "Readiness failed: Connection refused". Sửa thành Host=db (tên service) rồi up -d api.'
  }
  '5' = @{
    Chang = 1; Ten = 'Đổi .env mà vẫn chạy cấu hình cũ'; Phut = 15
    Apply = {
      param($S)
      Set-EnvValue 'RELEASE_ID' 'drill-v2'
      Step 'restart api (cách làm sai)' { Dc restart api } | Out-Null
      $S.MongDoi = @{ Release = 'drill-v2' }
    }
    TrieuChung = 'Bạn đổi RELEASE_ID=drill-v2 trong drills/su-co/.env để đánh dấu bản mới, rồi chạy "docker compose restart api". Header X-App-Version trả về vẫn là drill-v1. Yêu cầu: API phải báo drill-v2, không mất dữ liệu.'
    Them = {
      param($S)
      $v = (Get-Http "$Api/api/v1/version").Headers['X-App-Version']
      , @('X-App-Version là drill-v2', ("$v" -eq 'drill-v2'), "đang là '$v'")
    }
    DapAn = 'restart chỉ khởi động lại container cũ với cấu hình cũ; .env chỉ được đọc khi Compose TẠO container. Dùng docker compose up -d api: Compose thấy cấu hình đổi nên tạo lại container. Kiểm bằng docker compose exec api printenv Deployment__Release, hoặc header X-App-Version.'
  }
  '6' = @{
    Chang = 1; Ten = 'Đổi mật khẩu PostgreSQL rồi không vào được'; Phut = 25
    Apply = {
      param($S)
      Set-EnvValue 'APP_DB_PASSWORD' (New-Secret)
      Step 'up lại api với mật khẩu mới' { Dc up -d api } | Out-Null
    }
    TrieuChung = 'Đồng nghiệp đổi APP_DB_PASSWORD trong .env "cho an toàn hơn" rồi up lại. Từ đó shop không hiện sản phẩm. Yêu cầu: shop chạy lại với mật khẩu MỚI, không mất dữ liệu (không được down -v).'
    Them = {
      param($S)
      $pw = ((Read-Text (Join-Path $Ws '.env')) | Select-String '(?m)^APP_DB_PASSWORD=(.*)$').Matches[0].Groups[1].Value.Trim()
      , @('.env vẫn giữ mật khẩu mới', ($pw -eq $S.MongDoi.AppPw), 'mật khẩu trong .env khác mật khẩu đồng nghiệp đặt')
    }
    DapAn = 'POSTGRES_PASSWORD và APP_DB_PASSWORD chỉ có tác dụng LẦN ĐẦU tạo volume (init-db.sh). Volume đã có thì role ondo_app vẫn giữ mật khẩu cũ: log api có 28P01 password authentication failed. Sửa đúng: docker compose exec db psql -U postgres -d ondo_shop -c "ALTER ROLE ondo_app PASSWORD ''<mật khẩu mới trong .env>''" rồi docker compose up -d api. Vào được bằng postgres qua socket trong container vì pg_hba cho phép kết nối local (trust).'
  }
  '7' = @{
    Chang = 1; Ten = 'Tạo lại container, tưởng mất dữ liệu'; Phut = 20
    Apply = {
      param($S)
      Step 'đồng nghiệp down (không -v)' { Dc down } | Out-Null
      Edit-File 'compose.yaml' 'name: ondo-drill' 'name: ondo-drill-moi'
      Step 'đồng nghiệp up lại sau khi "đặt tên mới cho rõ"' { Dc up -d --wait db } | Out-Null
      Step 'migrate' { Dc run --rm migrate } | Out-Null
      Step 'api, web, proxy' { Dc up -d --wait api web proxy } | Out-Null
    }
    TrieuChung = 'Đồng nghiệp nói đã "dọn dẹp và đặt lại tên cho rõ" rồi chạy lại Compose. Giờ shop chạy, không lỗi, nhưng trống trơn: không còn sản phẩm nào, tài khoản admin cũng không đăng nhập được. Họ hỏi có phải mất hết dữ liệu không. Yêu cầu: lấy lại đúng dữ liệu cũ.'
    Them = {
      param($S)
      $r = Invoke-Native { docker ps --filter 'label=com.docker.compose.project=ondo-drill-moi' -q }
      , @('Không còn container nào của project ondo-drill-moi chạy', (-not $r.Out.Trim()), 'vẫn còn container ondo-drill-moi')
    }
    DapAn = 'Dữ liệu không mất. Dòng name: trong compose.yaml bị đổi thành ondo-drill-moi, nên Compose coi là project khác và tạo volume mới ondo-drill-moi_pgdata (trống). Volume cũ ondo-drill_pgdata vẫn còn: docker volume ls. Sửa: docker compose down (project mới), đổi name về ondo-drill, docker compose up -d. Volume ondo-drill-moi_pgdata trống có thể xóa sau khi chắc chắn.'
  }
  '8' = @{
    Chang = 2; Ten = 'Frontend lên mà không có dữ liệu'; Phut = 20
    Apply = {
      param($S)
      Edit-File 'proxy.conf' 'location ~ ^/(api|health)/ {' 'location ~ ^/(apis|health)/ {'
      Step 'tạo lại proxy với cấu hình mới' { Dc up -d --force-recreate proxy } | Out-Null
    }
    TrieuChung = 'Sau khi sửa proxy.conf "cho gọn", trang http://localhost:18000 vẫn hiện giao diện, nhưng danh sách sản phẩm trống và có báo lỗi. Gọi thẳng API ở cổng 18080 thì vẫn có dữ liệu.'
    DapAn = 'location của API bị gõ sai thành ^/(apis|health)/, nên /api/v1/product rơi xuống location / và đi vào web. Nginx trong web trả index.html (try_files) với mã 200 và Content-Type text/html, nên frontend không đọc được JSON. Dấu hiệu: curl.exe -s -i http://localhost:18000/api/v1/product trả text/html, không có X-App-Version. Sửa location, rồi docker compose restart proxy.'
  }
  '12' = @{
    Chang = 2; Ten = 'Nginx trả 502'; Phut = 20
    Apply = {
      param($S)
      Edit-File 'proxy.conf' "    location ~ ^/(api|health)/ {`n        proxy_pass http://api:8080;" "    location ~ ^/(api|health)/ {`n        proxy_pass http://api:8081;"
      Step 'tạo lại proxy với cấu hình mới' { Dc up -d --force-recreate proxy } | Out-Null
    }
    TrieuChung = 'Khách báo trang hiện "502 Bad Gateway" mỗi khi tải sản phẩm. Container api vẫn Up, gọi thẳng http://127.0.0.1:18080/health/ready thì 200.'
    DapAn = 'proxy_pass của location API trỏ api:8081, trong khi API nghe 8080. Log của proxy (docker compose logs proxy) có "connect() failed (111: Connection refused) while connecting to upstream, upstream: http://172.30.72.x:8081". API trực tiếp 200 nên lỗi nằm ở chặng Nginx → API. Sửa thành api:8080, docker compose restart proxy.'
  }
  '10' = @{
    Chang = 3; Ten = 'Đăng nhập xong, deploy lại là mất phiên'; Phut = 25
    Apply = {
      param($S)
      Edit-Service 'api' "    volumes:`n      - dpkeys:/keys`n" ''
      Step 'up lại api' { Dc up -d --wait api } | Out-Null
    }
    TrieuChung = 'Admin phàn nàn: cứ mỗi lần deploy (tạo lại container api) là bị đăng xuất, phải đăng nhập lại. Thử: đăng nhập ở http://localhost:18000, chạy docker compose up -d --force-recreate api, F5 là mất phiên.'
    Them = {
      param($S)
      $c = Get-LoginCookie $S
      if (-not $c) { return , @('Giữ phiên qua lần tạo lại api', $false, 'không đăng nhập được') }
      $null = Invoke-Native { Dc up -d --force-recreate --wait api }
      $null = Wait-Ready 60
      $me = Get-Http "$Proxy/api/v1/auth/me" -Headers @{ Cookie = $c }
      , @('Giữ phiên qua lần tạo lại api (đăng nhập → force-recreate api → /me vẫn 200)', ($me.Status -eq 200), "/me trả $($me.Status)")
    }
    DapAn = 'Service api mất dòng volumes: - dpkeys:/keys. Khóa Data Protection (dùng mã hóa cookie) nằm trong lớp ghi của container, tạo lại container là khóa mới sinh ra, cookie cũ không giải mã được → 401. Thêm lại volume rồi up -d api. Kiểm: docker compose exec api ls /keys có file key-*.xml; docker volume ls có ondo-drill_dpkeys đang được dùng.'
  }
  '16' = @{
    Chang = 3; Ten = 'Migration lỗi khi deploy'; Phut = 30
    Apply = {
      param($S)
      Write-Text (Join-Path $Ws 'migration-v2.sql') @'
-- Migration của bản v2: mọi sản phẩm có mã hàng (SKU) bắt buộc.
ALTER TABLE "Products" ADD COLUMN "Sku" varchar(40);
ALTER TABLE "Products" ALTER COLUMN "Sku" SET NOT NULL;
'@
      $r = Invoke-Native { Get-Content (Join-Path $Ws 'migration-v2.sql') -Raw | Dc exec -T db psql -U postgres -d ondo_shop -1 -v ON_ERROR_STOP=1 }
      $S.LogPipeline = $r.Out
    }
    TrieuChung = 'Pha migrate của bản v2 đỏ (pipeline chạy drills/su-co/migration-v2.sql bằng psql -1, tức là một transaction). Bản v1 vẫn đang chạy. Câu hỏi trước tiên: DB có bị đổi một phần không? Yêu cầu: sửa migration rồi chạy lại cho thành công, sao cho bản v1 ĐANG CHẠY vẫn thêm được sản phẩm mới.'
    Them = {
      param($S)
      $col = (Invoke-Native { Psql "SELECT count(*) FROM information_schema.columns WHERE table_name='Products' AND column_name='Sku'" }).Out.Trim()
      $nulls = (Invoke-Native { Psql 'SELECT count(*) FROM "Products" WHERE "Sku" IS NULL' }).Out.Trim()
      $c = Get-LoginCookie $S
      $post = if ($c) { Get-Http "$Proxy/api/v1/product" 'POST' @{ name = 'Thử ghi sau migration'; description = 'drill'; price = 1 } @{ Cookie = $c } } else { [pscustomobject]@{ Status = 0 } }
      if ($post.Status -eq 201) { $id = ($post.Body | ConvertFrom-Json).data.id; $null = Get-Http "$Proxy/api/v1/product/$id" 'DELETE' -Headers @{ Cookie = $c } }
      @(
        @('Có cột Sku', ($col -eq '1'), 'chưa có cột Sku: migration chưa chạy thành công'),
        @('Mọi sản phẩm cũ đã có Sku (không NULL)', ($col -eq '1' -and $nulls -eq '0'), "còn $nulls dòng NULL"),
        @('Bản v1 đang chạy vẫn thêm được sản phẩm (POST 201)', ($post.Status -eq 201), "POST trả $($post.Status)")
      )
    }
    DapAn = 'Lỗi: column "Sku" of relation "Products" contains null values. Vì chạy bằng psql -1 (một transaction, như mỗi migration của EF Core), lệnh ADD COLUMN cũng bị hoàn tác: DB nguyên vẹn, kiểm bằng \d "Products". Sửa theo expand-contract: thêm cột cho phép NULL hoặc có DEFAULT, chép giá trị cho dòng cũ (UPDATE ... SET "Sku" = ''SP-'' || "Id" WHERE "Sku" IS NULL), chỉ SET NOT NULL khi code mới đã luôn ghi Sku. Nếu SET NOT NULL ngay mà không DEFAULT, bản v1 (không biết Sku) sẽ lỗi 500 khi thêm sản phẩm.'
  }
  '17' = @{
    Chang = 3; Ten = 'Bản mới không chạy với DB chưa migrate'; Phut = 20; KhongNen = $true
    Truoc = {
      param($S)
      Step 'server mới: db' { Dc up -d --wait db } | Out-Null
      Step 'pipeline: api, web, proxy (quên bước migrate)' { Dc up -d --wait api web proxy } | Out-Null
      @{ CoMoc = $false }
    }
    TrieuChung = 'Lần deploy đầu lên một "server mới". Pipeline báo xong, container nào cũng Up, /health/live 200. Nhưng shop không có sản phẩm và báo lỗi. Yêu cầu: shop chạy đủ, có 6 sản phẩm demo, admin đăng nhập được (mật khẩu admin vẫn còn trong .env cho lần tạo đầu).'
    Them = {
      param($S)
      $p = Get-Http "$Proxy/api/v1/product?pageSize=100"
      $n = if ($p.Status -eq 200) { ($p.Body | ConvertFrom-Json).data.total } else { 0 }
      , @('Có ít nhất 6 sản phẩm', ($n -ge 6), "đang có $n")
    }
    DapAn = 'Thiếu bước migrate: bảng chưa có. /health/ready 503 và log "Readiness failed: 42P01: relation ""Products"" does not exist". Làm đúng thứ tự Bài 8: docker compose run --rm migrate, run --rm admin, run --rm seed (seed chỉ để học). Sau đó xóa ADMIN_PASSWORD khỏi .env. Phòng ngừa: migrate là một pha riêng của pipeline, lỗi thì dừng.'
  }
  '23' = @{
    Chang = 3; Ten = 'DB chết mà live vẫn 200'; Phut = 15
    Apply = {
      param($S)
      Step 'db dừng' { Dc stop db } | Out-Null
    }
    TrieuChung = 'Dịch vụ uptime (đang gọi /health/live) xanh suốt đêm. Sáng ra khách báo không xem được hàng. Yêu cầu: shop chạy lại, và ghi ra nên đổi gì ở phần giám sát.'
    DapAn = 'Container db đã dừng (docker compose ps -a: Exited). live không đụng DB nên vẫn 200; ready 503; /api/v1/product 500 kèm requestId. Sửa: docker compose up -d --wait db rồi kiểm ready. Phòng ngừa: uptime gọi request nghiệp vụ /api/v1/product (Bài 15), không gọi /health/live.'
  }
  'nt1' = @{
    Chang = 4; Ten = 'Nghiệm thu: trang chủ xanh mà đăng nhập hỏng'; Phut = 25
    Apply = {
      param($S)
      Edit-File 'proxy.conf' "    location ~ ^/(api|health)/ {`n" "    location ~ ^/(api|health)/ {`n        limit_except GET HEAD { deny all; }   # chặn method lạ cho an toàn`n"
      Step 'tạo lại proxy với cấu hình mới' { Dc up -d --force-recreate proxy } | Out-Null
    }
    TrieuChung = 'Bạn vừa nhận bàn giao một proxy.conf "đã tăng cường bảo mật". Nghiệm thu nhanh: trang chủ 200, danh sách sản phẩm hiện đủ. Nhưng admin báo không đăng nhập được. Yêu cầu: tìm, sửa, và viết lại danh sách nghiệm thu để lần sau bắt được lỗi này.'
    DapAn = 'Trong location API có limit_except GET HEAD { deny all; }: mọi POST (đăng nhập, thêm sản phẩm, hỏi AI) bị Nginx trả 403 trước khi tới API. Dấu hiệu: 403 không có X-App-Version (nhưng có X-Request-ID do Nginx gắn), log API không có dòng rid cho mã đó, log proxy có "access forbidden by rule". Sửa: bỏ khối đó. Nghiệm thu phải có ít nhất một request GHI (đăng nhập), không chỉ GET.'
  }
  'nt2' = @{
    Chang = 4; Ten = 'Nghiệm thu: trang chủ xanh mà API trả 400'; Phut = 25
    Apply = {
      param($S)
      Edit-File 'proxy.conf' "    location ~ ^/(api|health)/ {`n        proxy_pass http://api:8080;`n        proxy_set_header Host `$host;" "    location ~ ^/(api|health)/ {`n        proxy_pass http://api:8080;`n        proxy_set_header Host shop.example.com;"
      Step 'tạo lại proxy với cấu hình mới' { Dc up -d --force-recreate proxy } | Out-Null
    }
    TrieuChung = 'proxy.conf vừa được "đồng bộ với cấu hình VPS". Nghiệm thu: trang chủ 200. Nhưng sản phẩm không hiện, đăng nhập không được. Gọi thẳng API ở 18080 thì mọi thứ bình thường.'
    DapAn = 'Location API ghi cứng proxy_set_header Host shop.example.com. API chỉ nhận Host trong AllowedHosts (localhost;127.0.0.1), nên trả 400 "Bad Request - Invalid Hostname" (text/html, không có X-App-Version) cho mọi request qua proxy. Gọi thẳng 18080 dùng Host 127.0.0.1 nên vẫn được. Sửa: proxy_set_header Host $host; (giữ Host khách gửi). So hai lần gọi (Bài 11): cùng đường dẫn, khác chặng, khác kết quả → lỗi ở chặng Nginx.'
  }
  '18' = @{
    Chang = 5; Ten = 'Rollback code mà DB đã đổi'; Phut = 25
    Apply = {
      param($S)
      Step 'migration "contract" của bản v2 đã chạy' { Psql 'ALTER TABLE "Products" RENAME COLUMN "Description" TO "MoTa"' } | Out-Null
    }
    TrieuChung = 'Bản v2 đổi tên cột Description thành MoTa (migration chạy xong). v2 có lỗi khác nên đội đã rollback về image v1 (chính là image đang chạy). Ngay sau rollback, toàn bộ shop lỗi 500. Yêu cầu: shop chạy lại bằng v1, KHÔNG mất mô tả sản phẩm nào.'
    DapAn = 'Image v1 vẫn truy vấn cột "Description", nhưng cột đã thành "MoTa": log có 42703 column p.Description does not exist. Rollback image không đưa schema về. Sửa nhanh và giữ dữ liệu: ALTER TABLE "Products" RENAME COLUMN "MoTa" TO "Description" (không DROP rồi ADD: sẽ mất mô tả). Phòng ngừa: expand-contract, bước contract (đổi tên, xóa cột cũ) chỉ chạy khi chắc không còn quay về bản cũ.'
  }
  '19' = @{
    Chang = 5; Ten = 'Backup có, restore không đúng'; Phut = 35
    Apply = {
      param($S)
      $dir = Join-Path $Ws 'backup'; New-Item -ItemType Directory -Force $dir | Out-Null
      $name = 'ondo-' + (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmm') + 'Z.dump'
      Step 'backup đêm qua' { Dc exec -T db pg_dump -U postgres -d ondo_shop -Fc -f /tmp/ondo.dump } | Out-Null
      Step 'chép backup ra ngoài' { Dc cp db:/tmp/ondo.dump (Join-Path $dir $name) } | Out-Null
      Step 'mất server: xóa sạch' { Dc down -v } | Out-Null
      Step 'server mới: db trống' { Dc up -d --wait db } | Out-Null
      Step 'đồng nghiệp chạy migrate TRƯỚC' { Dc run --rm migrate } | Out-Null
      Set-EnvValue 'ADMIN_PASSWORD' (New-Secret)
      Step 'pipeline tạo admin (mật khẩu tạm mới)' { Dc run --rm admin } | Out-Null
      Step 'seed hàng demo cho shop khỏi trống' { Dc run --rm seed } | Out-Null
      Remove-EnvKey 'ADMIN_PASSWORD'
      Step 'chép backup vào db' { Dc cp (Join-Path $dir $name) db:/tmp/ondo.dump } | Out-Null
      $r = Invoke-Native { Dc exec -T db pg_restore -U postgres -d ondo_shop /tmp/ondo.dump }
      $S.LogPipeline = "pg_restore exit $($r.Code)`n" + $r.Out
      Step 'api, web, proxy' { Dc up -d --wait api web proxy } | Out-Null
      $S.BanBackup = $name
    }
    TrieuChung = 'Server cũ mất. Đồng nghiệp dựng server mới bằng đúng pipeline thường ngày (migrate, tạo admin, seed hàng demo), rồi restore bản backup đêm qua (drills/su-co/backup/). pg_restore in ra một loạt lỗi và thoát mã khác 0, nhưng shop "trông vẫn chạy": có hàng, có trang admin. Yêu cầu: chứng minh dữ liệu đã đúng như bản backup, hoặc làm lại cho đúng.'
    DapAn = 'Sai thứ tự: migrate tạo bảng trước, admin và seed ghi dòng Id 1..6 vào đó. pg_restore báo relation already exists (bảng), rồi COPY của Products và Users hỏng vì trùng khóa chính, nên KHÔNG dòng nào của backup vào được: shop đang hiện 6 sản phẩm demo, không có sản phẩm mốc, admin là tài khoản mới chứ không phải tài khoản trong backup. Shop trông vẫn chạy chính là cái bẫy. Làm lại theo Bài 13: docker compose down -v (chỉ project ondo-drill), up -d --wait db (volume mới, init-db tạo role), docker compose cp bản dump vào db, pg_restore -U postgres -d ondo_shop, kiểm exit 0, rồi mới run --rm migrate (0 migration mới), up -d api web proxy. Kiểm: số dòng và checksum Products.'
  }
  '20' = @{
    Chang = 5; Ten = 'Ổ đĩa đầy'; Phut = 30
    Truoc = {
      param($S)
      Edit-Service 'db' "      - pgdata:/var/lib/postgresql/data`n" ''
      Edit-Service 'db' "    healthcheck:`n" "    tmpfs:`n      - /var/lib/postgresql/data:size=96m,uid=999,gid=999,mode=0700`n    healthcheck:`n"
    }
    Apply = {
      param($S)
      $null = Invoke-Native { Dc exec -T db sh -c 'mkdir -p /var/lib/postgresql/data/dump-tam && dd if=/dev/zero of=/var/lib/postgresql/data/dump-tam/ondo-thang-truoc.dump bs=1M 2>/dev/null; sync' }
    }
    TrieuChung = 'Sáng nay admin nhập lô hàng mới (30 sản phẩm, mô tả dài) thì phần lớn báo lỗi máy chủ, dù khách vẫn xem hàng bình thường. Đây là "VPS" có ổ dữ liệu nhỏ (96 MB). Yêu cầu: nhập lại được cả lô, không mất sản phẩm nào, và ghi ra cách phòng ngừa.'
    Them = {
      param($S)
      # Một lô 30 sản phẩm mô tả dài: buộc PostgreSQL cấp thêm trang mới (một dòng nhỏ lọt vào trang còn chỗ thì chưa chứng minh được gì)
      $c = Get-LoginCookie $S
      $ok = 0; $ids = @()
      if ($c) {
        foreach ($k in 1..30) {
          # mô tả ngẫu nhiên khoảng 1,3 KB: không nén được, dưới ngưỡng TOAST, nên mỗi dòng chiếm chỗ thật trong trang dữ liệu
          $desc = -join (1..40 | ForEach-Object { [guid]::NewGuid().ToString('N') })
          $post = Get-Http "$Proxy/api/v1/product" 'POST' @{ name = "Lô diễn tập $k"; description = $desc; price = 1 } @{ Cookie = $c }
          if ($post.Status -eq 201) { $ok++; $ids += ($post.Body | ConvertFrom-Json).data.id }
        }
        foreach ($id in $ids) { $null = Get-Http "$Proxy/api/v1/product/$id" 'DELETE' -Headers @{ Cookie = $c } }
      }
      , @('Nhập được cả lô 30 sản phẩm (mỗi POST 201; xong thì script tự xóa lô)', ($ok -eq 30), "$ok/30 POST thành công")
    }
    DapAn = 'Ổ dữ liệu của db đầy 100% vì một file dump cũ (dump-tam/ondo-thang-truoc.dump) nằm cùng ổ. Đọc: log api có "53100: could not extend file ... No space left on device"; docker compose exec db df -h /var/lib/postgresql/data; du -sh tìm thư mục lớn. Sửa: xóa ĐÚNG file dump cũ (không bao giờ xóa file trong base/ hay pg_wal/), kiểm ghi lại được. Phòng ngừa: backup để ngoài ổ dữ liệu và có luật xóa bản cũ, cảnh báo df trên 80% (Bài 15).'
  }
  '21' = @{
    Chang = 5; Ten = 'API bị OOM'; Phut = 25
    Apply = {
      param($S)
      Edit-Service 'api' "    restart: unless-stopped`n" "    restart: unless-stopped`n    mem_limit: 40m       # ""tiết kiệm RAM cho VPS nhỏ""`n    memswap_limit: 40m   # ""và không cho dùng swap""`n"
      $null = Invoke-Native { Dc up -d api }
    }
    TrieuChung = 'Sau khi ai đó "tiết kiệm RAM cho VPS nhỏ", trang vẫn mở nhưng sản phẩm không hiện, gọi /api thì 502. docker compose ps lúc thấy api Up, lúc thấy Restarting. Yêu cầu: shop ổn định, và nói được bằng chứng nào cho thấy đây là thiếu RAM chứ không phải lỗi code.'
    Them = {
      param($S)
      Start-Sleep 5
      $i = (Invoke-Native { docker inspect -f '{{.State.Status}} {{.State.OOMKilled}} {{.RestartCount}} {{.HostConfig.Memory}}' ondo-drill-api-1 }).Out.Trim() -split ' '
      @(
        @('api đang chạy, không bị OOMKilled, chưa restart lần nào', ($i[0] -eq 'running' -and $i[1] -eq 'false' -and $i[2] -eq '0'), "trạng thái: $($i -join ' ')"),
        @('Giới hạn RAM của api là 0 (không giới hạn) hoặc ít nhất 256 MB', ([long]$i[3] -eq 0 -or [long]$i[3] -ge 256MB), "Memory=$($i[3])")
      )
    }
    DapAn = 'mem_limit: 40m kèm memswap_limit: 40m (không swap) quá nhỏ cho một app .NET: chưa khởi động xong đã chạm trần. Kernel giết tiến trình, container thoát mã 137, restart policy dựng lại, rồi bị giết tiếp. (Chỉ mem_limit mà còn swap thì app có thể sống, chậm đi, vì Docker mặc định cho swap gấp đôi.) Bằng chứng: docker inspect ondo-drill-api-1 có OOMKilled=true và RestartCount tăng; docker compose ps thấy Restarting; docker stats chạm giới hạn. Sửa: đặt mem_limit theo số đo thật (ví dụ 256m–512m), up -d api.'
  }
  '24' = @{
    Chang = 5; Ten = 'AI chết mà shop vẫn phải bán'; Phut = 20
    Apply = {
      param($S)
      Set-EnvValue 'AI_ENABLED' 'true'
      Step 'bật AI rồi up api' { Dc up -d --wait api } | Out-Null
    }
    TrieuChung = 'Tối qua có người bật trợ lý AI (AI_ENABLED=true) cho môi trường này. Khách báo ô trợ lý luôn trả "Trợ lý AI đang tạm nghỉ". Yêu cầu: (1) chứng minh khách vẫn mua được hàng, (2) tìm nguyên nhân trong log, (3) đưa hệ thống về trạng thái nhất quán: AI tắt hẳn, hoặc AI chạy được thật.'
    Them = {
      param($S)
      $st = Get-Http "$Proxy/api/v1/ai/status"
      $on = $st.Status -eq 200 -and ($st.Body | ConvertFrom-Json).data.enabled
      if (-not $on) { return , @('AI ở trạng thái nhất quán (đã tắt hẳn)', $true, '') }
      $s = Get-Http "$Proxy/api/v1/ai/ask-stream?q=$([uri]::EscapeDataString('áo thun đi học'))" -Timeout 60
      , @('AI bật thì phải trả lời được (ask-stream không có event: error)', ($s.Status -eq 200 -and $s.Body -notmatch 'event: error'), 'ask-stream vẫn có event: error')
    }
    DapAn = 'AI_ENABLED=true nhưng môi trường không có service ollama (Lab 6: COMPOSE_PROFILES=ai). Shop vẫn bán: /api/v1/product 200. Ô trợ lý dùng ask-stream nên mã vẫn 200, lỗi nằm trong event: error; log api có "AI stream failed ... Name or service not known (ollama:11434)". Sửa nhất quán: AI_ENABLED=false rồi up -d api (hoặc bật ollama và tải model như Lab 6). Phòng ngừa: đếm AI stream failed theo log (Bài 14).'
  }
  '25' = @{
    Chang = 5; Ten = 'Mất máy chủ, dựng lại từ backup'; Phut = 45
    Apply = {
      param($S)
      $off = Join-Path $Ws 'offsite'; New-Item -ItemType Directory -Force $off | Out-Null
      $name = 'nightly-' + (Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmm') + 'Z.dump'
      Step 'backup đêm qua' { Dc exec -T db pg_dump -U postgres -d ondo_shop -Fc -f /tmp/ondo.dump } | Out-Null
      Step 'bản backup nằm ngoài máy' { Dc cp db:/tmp/ondo.dump (Join-Path $off $name) } | Out-Null
      $envText = Read-Text (Join-Path $Ws '.env')
      $pg = ($envText | Select-String '(?m)^POSTGRES_PASSWORD=(.*)$').Matches[0].Groups[1].Value.Trim()
      $app = ($envText | Select-String '(?m)^APP_DB_PASSWORD=(.*)$').Matches[0].Groups[1].Value.Trim()
      Write-Text (Join-Path $off 'ket-bi-mat.txt') "# Giả lập trình quản lý mật khẩu của bạn. Chỉ có ở đây, không có trên máy chủ.`nPOSTGRES_PASSWORD=$pg`nAPP_DB_PASSWORD=$app`nADMIN_EMAIL=admin@drill.test`n# mật khẩu admin: không cần, tài khoản nằm trong backup`n"
      Step 'MẤT MÁY CHỦ: xóa container, volume, .env' { Dc down -v } | Out-Null
      Remove-Item (Join-Path $Ws '.env') -Force
      $S.BanBackup = $name
    }
    TrieuChung = 'Máy chủ mất hẳn: không còn container, volume hay .env. Bạn còn: mã nguồn (compose.yaml, proxy.conf trong drills/su-co), bản backup đêm qua và "két mật khẩu" trong drills/su-co/offsite/. Mục tiêu RTO: 45 phút. Bấm giờ từ bây giờ. Yêu cầu: shop chạy lại đủ dữ liệu, admin đăng nhập được; ghi thời gian thật và mọi chỗ sổ vận hành còn thiếu.'
    DapAn = 'Thứ tự Bài 13: tạo .env từ két (POSTGRES_PASSWORD, APP_DB_PASSWORD, RELEASE_ID), docker compose up -d --wait db (volume mới, init-db tạo role), docker compose cp offsite/nightly-...dump db:/tmp/ondo.dump, docker compose exec -T db pg_restore -U postgres -d ondo_shop /tmp/ondo.dump (exit 0), docker compose run --rm migrate (0 migration mới), docker compose up -d --wait api web proxy, kiểm ready, đếm sản phẩm, checksum, đăng nhập. -Check in thời gian từ lúc mất máy.'
  }
}

# Đăng nhập admin qua proxy, trả chuỗi "ondo_auth=..." để gửi lại (cookie Secure không tự đi qua http, nên tự gắn header)
function Get-LoginCookie($S) {
  $r = Get-Http "$Proxy/api/v1/auth/login" 'POST' @{ email = $S.AdminEmail; password = $S.AdminPassword }
  if ($r.Status -ne 200) { return $null }
  $sc = @($r.Headers['Set-Cookie']) -join ';'
  $m = [regex]::Match($sc, 'ondo_auth=[^;]+')
  if ($m.Success) { $m.Value } else { $null }
}

# ---------------------------------------------------------------- -Check
function Invoke-Check {
  $S = Get-State
  if (-not $S) { Say 'Chưa có buổi diễn tập nào. Chạy: ./drills/drill.ps1 -Chang N' Yellow; return }
  $case = $Cases[$S.Ca]
  $tieuDe = if ($case) { "Ca $($S.Ca): $($case.Ten)" } else { 'môi trường sạch (-Sach)' }
  Say "`nKiểm tiêu chí khôi phục · $tieuDe" Cyan
  $rows = [System.Collections.Generic.List[object]]::new()

  $ps = Invoke-Native { Dc ps --format '{{.Service}} {{.State}}' }
  $running = @($ps.Out -split "`n" | Where-Object { $_ -match ' running$' } | ForEach-Object { ($_ -split ' ')[0] })
  $missing = @(@('db', 'api', 'web', 'proxy') | Where-Object { $_ -notin $running })
  $rows.Add(@('Bốn service db, api, web, proxy đang chạy', ($missing.Count -eq 0), "đang chạy: $($running -join ', ')"))

  $ready = Get-Http "$Api/health/ready"
  $rows.Add(@('API trực tiếp: /health/ready = 200', ($ready.Status -eq 200), "trả $($ready.Status)"))

  $homePage = Get-Http "$Proxy/"
  $rows.Add(@('Trang chủ qua proxy: 200 text/html', ($homePage.Status -eq 200 -and $homePage.Type -like 'text/html*'), "trả $($homePage.Status) $($homePage.Type)"))

  $prod = Get-Http "$Proxy/api/v1/product?pageSize=100"
  $json = $null; if ($prod.Type -like 'application/json*') { try { $json = $prod.Body | ConvertFrom-Json } catch {} }
  $rows.Add(@('Sản phẩm qua proxy: JSON, success = true', ($prod.Status -eq 200 -and $json.success -eq $true), "trả $($prod.Status) $($prod.Type)"))
  if ($S.CoMoc) {
    $hasMarker = $json -and @($json.data.items | Where-Object { $_.name -eq $MarkerName }).Count -eq 1
    $why = if (-not $json -or $json.success -ne $true) { 'chưa đọc được danh sách sản phẩm qua proxy' } else { 'không thấy sản phẩm mốc: dữ liệu cũ không còn, hoặc đang nhìn vào volume khác' }
    $rows.Add(@('Dữ liệu cũ còn: có sản phẩm mốc', $hasMarker, $why))
    $sum = Get-Checksum $S.MaxId
    $rows.Add(@('Dữ liệu cũ đúng từng giá trị: checksum Products khớp lúc dựng', ($sum -eq $S.Checksum), 'checksum khác (hoặc không đọc được bảng)'))
  }
  $cookie = Get-LoginCookie $S
  $rows.Add(@('Admin đăng nhập qua proxy: 200', [bool]$cookie, 'đăng nhập không thành công'))

  if ($case.Them) {
    $extra = @(& $case.Them $S)
    if ($extra.Count -gt 0 -and $extra[0] -isnot [array]) { $extra = @(, $extra) }   # một dòng tiêu chí
    foreach ($r in $extra) { $rows.Add($r) }
  }

  $ok = $true
  foreach ($r in $rows) {
    if ($r[1]) { Say "  [ĐẠT]      $($r[0])" Green } else { $ok = $false; Say "  [CHƯA ĐẠT] $($r[0]) · $($r[2])" Red }
  }
  $min = [math]::Round(((Get-Date) - [datetime]$S.BatDau).TotalMinutes, 1)
  if (-not $case) { if ($ok) { Say "`nKẾT QUẢ: ĐẠT." Green } else { Say "`nKẾT QUẢ: CHƯA ĐẠT." Yellow }; return }
  Say "`nThời gian từ lúc cài lỗi: $min phút (gợi ý: $($case.Phut) phút)." Gray
  if ($ok) { Say 'KẾT QUẢ: ĐẠT. Giờ viết báo cáo ngắn (nguyên nhân gốc, cách sửa, phòng ngừa) rồi mới mở đáp án: -DapAn' Green }
  else { Say 'KẾT QUẢ: CHƯA ĐẠT. Sửa tiếp rồi chạy lại -Check.' Yellow }
}

# ---------------------------------------------------------------- điểm vào
switch ($PSCmdlet.ParameterSetName) {
  'DanhSach' {
    Say 'Các ca diễn tập chạy trên máy, theo chặng (ca nào được chọn thì script không nói trước):' Cyan
    foreach ($k in $Cases.Keys) { Say ("  Chặng {0} · Ca {1,-4} {2} (~{3} phút)" -f $Cases[$k].Chang, $k, $Cases[$k].Ten, $Cases[$k].Phut) }
    Say "`nDùng: ./drills/drill.ps1 -Chang N [-Ca K] · -Check · -DapAn · -Reset · -Sach (môi trường không lỗi)" Gray
  }
  'Reset' {
    Say 'Xóa môi trường diễn tập (project ondo-drill, ondo-drill-moi và thư mục drills/su-co)...' Cyan
    Remove-Drill
    Say 'Xong. Volume của project khác (ondo-lab...) không bị đụng tới: docker volume ls' Green
  }
  'DapAn' {
    if (-not (Test-Path $AnswerFile)) { Say 'Chưa có buổi diễn tập nào.' Yellow; return }
    Say 'Đáp án tóm tắt (chi tiết và phòng ngừa ở trang "Diễn tập sự cố và tự đánh giá" của chặng):' Cyan
    Say ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((Get-Content $AnswerFile -Raw).Trim())))
  }
  'Check' { Invoke-Check }
  'Sach' {
    Say 'Dựng môi trường diễn tập SẠCH, không cài lỗi (project ondo-drill)...' Cyan
    Remove-Drill
    Build-Images
    $admin = Initialize-Workspace
    $S = @{ Ca = 'sach'; Chang = 0; AdminEmail = $admin.AdminEmail; AdminPassword = $admin.AdminPassword; CoMoc = $false }
    $base = Start-Baseline; foreach ($k in $base.Keys) { $S[$k] = $base[$k] }
    $S.BatDau = (Get-Date).ToString('o')
    Save-State $S
    if (Test-Path $AnswerFile) { Remove-Item $AnswerFile -Force }
    Say "`nXong. Không có lỗi nào được cài." Green
    Say "Thư mục làm việc: $Ws (project ondo-drill)" Gray
    Say '  Trang: http://localhost:18000 · API trực tiếp: http://127.0.0.1:18080' Gray
    Say "  Admin: $($S.AdminEmail) / $($S.AdminPassword)" Gray
    Say '  Kiểm: ./drills/drill.ps1 -Check · Xóa khi xong: ./drills/drill.ps1 -Reset' Gray
  }
  'Chang' {
    $pool = @($Cases.Keys | Where-Object { $Cases[$_].Chang -eq $Chang })
    if ($Ca) {
      if (-not $Cases.Contains($Ca) -or $Cases[$Ca].Chang -ne $Chang) { throw "Chặng $Chang không có ca '$Ca'. Các ca: $($pool -join ', ')." }
      $id = $Ca
    } else { $id = Get-Random -InputObject $pool }
    $case = $Cases[$id]

    Say "Dựng môi trường diễn tập Chặng $Chang (project ondo-drill)..." Cyan
    Remove-Drill
    Build-Images
    $admin = Initialize-Workspace
    $S = @{ Ca = $id; Chang = $Chang; AdminEmail = $admin.AdminEmail; AdminPassword = $admin.AdminPassword; CoMoc = $false }
    if ($case.Truoc) { $extra = & $case.Truoc $S; if ($extra -is [hashtable]) { foreach ($k in $extra.Keys) { $S[$k] = $extra[$k] } } }
    if (-not $case.KhongNen) { $base = Start-Baseline; foreach ($k in $base.Keys) { $S[$k] = $base[$k] } }
    if ($case.Apply) { Say '  · cài lỗi...' DarkGray; & $case.Apply $S }
    if ($id -eq '6') { $S.MongDoi = @{ AppPw = ((Read-Text (Join-Path $Ws '.env')) | Select-String '(?m)^APP_DB_PASSWORD=(.*)$').Matches[0].Groups[1].Value.Trim() } }
    $S.BatDau = (Get-Date).ToString('o')
    Save-State $S
    Write-Text $AnswerFile ([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("Ca $id · $($case.Ten)`n$($case.DapAn)")))

    Say "`n================ SỰ CỐ (Chặng $Chang) ================" Yellow
    Say $case.TrieuChung White
    if ($S.LogPipeline) { Say "`nLog pipeline:" Yellow; Say $S.LogPipeline DarkGray }
    Say "`nThư mục làm việc: $Ws" Gray
    Say '  cd vào đó rồi dùng docker compose như bình thường (project ondo-drill).' Gray
    Say '  Trang: http://localhost:18000 · API trực tiếp: http://127.0.0.1:18080' Gray
    Say "  Admin (khi cần đăng nhập để thấy triệu chứng): $($S.AdminEmail) / $($S.AdminPassword)" Gray
    Say "  Thời gian gợi ý: $($case.Phut) phút. Ghi lại: triệu chứng → giả thuyết → kiểm chứng → nguyên nhân gốc → sửa → xác minh." Gray
    Say "`nXong thì chạy: ./drills/drill.ps1 -Check" Cyan
  }
}
