[CmdletBinding()]
param(
    [switch]$VerifyOnly,
    [switch]$RunInvitationFlow,
    [switch]$RecreateGroupService,
    [string]$ApiBaseUrl = "http://localhost:9080",
    [ValidatePattern('^[a-fA-F0-9]{24}$')]
    [string]$GroupId = "6b33d685c422c580adcceb7b"
)

$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Join-Path $PSScriptRoot "..")

$stageNames = @(
    "Prerequisites",
    "Invocation mode",
    "Project files",
    "Docker executable",
    "Docker engine",
    "Docker Compose plugin",
    "GROUP_MONGO_URI",
    "Local CA bundle",
    "Compose configuration",
    "PowerShell HTTP client",
    "MongoDB replica set",
    "MongoDB/User/Group containers",
    "User Service HTTP readiness",
    "Group Service startup",
    "Outbound gRPC CA bundle mount",
    "GetUserByEmail gRPC",
    "CheckUserExists gRPC",
    "Invitee registration",
    "Owner account login",
    "Invitee account login",
    "Account separation",
    "Group owner authorization",
    "Group capacity",
    "Existing invitation guard",
    "Invitation creation",
    "Pending invitation retrieval",
    "Invitation acceptance",
    "Persisted group membership"
)
$script:Stages = [ordered]@{}
foreach ($name in $stageNames) {
    $script:Stages[$name] = [pscustomobject]@{ Status = "SKIPPED"; Details = "Not run" }
}
$script:FailureMessage = "Verification stopped after a failed prerequisite."
$script:CurrentStage = "Prerequisites"
$script:ComposeFiles = @(
    "-f", ".\docker-compose.yml",
    "-f", ".\docker-compose.local-mtls.yml"
)

function Set-Stage {
    param([string]$Name, [ValidateSet("PASS", "FAIL", "SKIPPED")][string]$Status, [string]$Details)
    $script:Stages[$Name] = [pscustomobject]@{ Status = $Status; Details = $Details }
}

function Stop-Verification {
    param([string]$Stage, [string]$Details)
    $script:CurrentStage = $Stage
    Set-Stage -Name $Stage -Status "FAIL" -Details $Details
    $script:FailureMessage = $Details
    throw "Verification stopped."
}

function Get-SafeDiagnostic {
    param([string]$Text)
    if ([string]::IsNullOrWhiteSpace($Text)) { return "The operation failed without a diagnostic message." }
    $safe = $Text -replace '-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----', "[REDACTED PRIVATE KEY]"
    $safe = $safe -replace "(?i)\b(?:Bearer|Basic)\s+[^\s,;]+", "[REDACTED AUTHORIZATION]"
    $safe = $safe -replace '(?i)\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|rediss|amqps?|memcached)://[^\s"'']+', "[REDACTED CONNECTION STRING]"
    $safe = $safe -replace "(?i)\b(password|passwd|pwd|token|secret|authorization)\s*[:=]\s*[^\s,;]+", '$1=[REDACTED]'
    $safe = $safe -replace "\beyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b", "[REDACTED JWT]"
    if ($safe.Length -gt 240) { $safe = $safe.Substring(0, 240) }
    return $safe
}

function Get-SafeApiMessage {
    param([string]$Content)
    $message = "No safe API message provided."
    try {
        $json = $Content | ConvertFrom-Json
        if ($json.message -is [string] -and -not [string]::IsNullOrWhiteSpace($json.message)) {
            $message = $json.message
        }
    } catch { }
    $message = $message -replace "(?i)\b(?:Bearer|Basic)\s+[^\s,;]+", "[REDACTED AUTHORIZATION]"
    $message = $message -replace '(?i)\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|rediss|amqps?|memcached)://[^\s"'']+', "[REDACTED CONNECTION STRING]"
    $message = $message -replace "(?i)\b(password|passwd|pwd|token|secret|authorization)\s*[:=]\s*[^\s,;]+", '$1=[REDACTED]'
    $message = $message -replace "\beyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b", "[REDACTED JWT]"
    if ($message.Length -gt 220) { $message = $message.Substring(0, 220) }
    return $message
}

function Get-LoginFailureReason {
    param([int]$StatusCode, [string]$Message)
    $safeMessage = if ([string]::IsNullOrWhiteSpace($Message)) { "No safe API message provided." } else { Get-SafeDiagnostic -Text $Message }
    switch ($StatusCode) {
        0 { return "User Service unavailable: no HTTP response was received." }
        401 { return "Invalid credentials or account not registered (HTTP 401). User Service intentionally uses the same response for both cases." }
        404 { return "User Service login endpoint or account was not found (HTTP 404): $safeMessage" }
        { $_ -ge 500 } { return "User Service unavailable (HTTP $StatusCode): $safeMessage" }
        default { return "Unexpected User Service login response (HTTP $StatusCode): $safeMessage" }
    }
}

function Get-GrpcFailureMessage {
    param($Result)
    if ($null -eq $Result) { return "gRPC verification did not return structured output." }
    $operation = if ([string]::IsNullOrWhiteSpace([string]$Result.operation)) { "Unknown gRPC operation" } else { [string]$Result.operation }
    $code = if ($null -eq $Result.statusCode) { "unavailable" } else { [string]$Result.statusCode }
    $statusName = if ([string]::IsNullOrWhiteSpace([string]$Result.statusName)) { "UNKNOWN" } else { [string]$Result.statusName }
    $message = Get-SafeDiagnostic -Text ([string]$Result.message)
    if ($operation -eq "GetUserByEmail" -and $Result.responseReceived -and $Result.responseValid -and $Result.userFound -eq $false) {
        $baseUrl = if ([string]::IsNullOrWhiteSpace([string]$ApiBaseUrl)) { "http://localhost:9080" } else { $ApiBaseUrl.TrimEnd("/") }
        return "GetUserByEmail: USER_NOT_FOUND (gRPC $code/$statusName); valid response received, user found=false. Verify the email belongs to a registered account. If needed, register an approved test user through POST $baseUrl/api/v1/users/register with the controller fields name, email, phone, and password; email and phone must be unique. No account was created by this script."
    }
    if ($operation -eq "GetUserByEmail" -and $Result.responseReceived -and -not $Result.responseValid) {
        return "GetUserByEmail: invalid protobuf response (gRPC $code/$statusName); response received=true, user found=$($Result.userFound). $message"
    }
    if ($message -match "(?i)CERTIFICATE_VERIFY_FAILED|certificate verify|certificate validation|certificate has expired|self[- ]signed certificate|unable to get local issuer|unknown ca|certificate chain") {
        return "${operation}: certificate verification failure indicated (gRPC $code/$statusName); response received=$($Result.responseReceived); user found=$($Result.userFound). $message"
    }
    if ($message -match "(?i)TLS handshake|SSL handshake|handshake failed") {
        return "${operation}: TLS handshake failure indicated (gRPC $code/$statusName); response received=$($Result.responseReceived); user found=$($Result.userFound). $message"
    }
    return "$operation failed: gRPC $code/$statusName; response received=$($Result.responseReceived); user found=$($Result.userFound). $message"
}

function Test-DifferentLoginAccounts {
    param([string]$OwnerId, [string]$InviteeId)
    $idPattern = '^[a-fA-F0-9]{24}$'
    return ($OwnerId -match $idPattern) -and ($InviteeId -match $idPattern) -and
        -not [string]::Equals($OwnerId, $InviteeId, [StringComparison]::OrdinalIgnoreCase)
}

function Test-RegistrationInput {
    param([string]$Name, [string]$Email, [string]$Phone, [Security.SecureString]$Password)
    if ([string]::IsNullOrWhiteSpace($Name)) { return "Name is required." }
    if ([string]::IsNullOrWhiteSpace($Email) -or $Email.Trim().Length -gt 254 -or $Email.Trim() -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$') { return "Enter a valid email address (maximum 254 characters)." }
    if ([string]::IsNullOrWhiteSpace($Phone)) { return "Phone is required. The User Service model requires a unique, non-empty phone value and defines no additional format rule." }
    if ($null -eq $Password -or $Password.Length -lt 8) { return "Password must contain at least 8 characters." }
    return $null
}

function Get-GroupRoleForUser {
    param($Group, [string]$UserId)
    if ($null -eq $Group -or $null -eq $Group.members) { return $null }
    foreach ($member in $Group.members) {
        $memberId = $member.userId
        if ($null -ne $memberId -and $null -ne $memberId._id) { $memberId = $memberId._id }
        if ([string]$memberId -eq $UserId) { return [string]$member.role }
    }
    return $null
}

function Get-RegistrationFailureReason {
    param([int]$StatusCode, [string]$Message)
    $safeMessage = Get-SafeDiagnostic -Text $Message
    if ($StatusCode -eq 409) { return "Registration returned HTTP 409 because the email OR phone may already exist. The script will not assume the email is registered, overwrite an account, or reset its password. $safeMessage" }
    if ($StatusCode -eq 0) { return "Registration request received no HTTP response; no account creation was confirmed." }
    return "Registration failed with HTTP $StatusCode. $safeMessage"
}

function Invoke-UserRegistration {
    param([string]$Name, [string]$Email, [string]$Phone, [Security.SecureString]$Password)
    $pointer = [IntPtr]::Zero
    $passwordText = $null
    $bodyText = $null
    $request = $null
    $response = $null
    try {
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Password)
        $passwordText = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        $bodyText = @{ name = $Name.Trim(); email = $Email.Trim().ToLowerInvariant(); phone = $Phone.Trim(); password = $passwordText } | ConvertTo-Json -Compress
        $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Post, [Uri]($ApiBaseUrl.TrimEnd("/") + "/api/v1/users/register"))
        $request.Content = [System.Net.Http.StringContent]::new($bodyText, [System.Text.Encoding]::UTF8, "application/json")
        $response = $script:HttpClient.SendAsync($request).GetAwaiter().GetResult()
        $content = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        $statusCode = [int]$response.StatusCode
        $json = $null
        try { $json = $content | ConvertFrom-Json } catch { }
        return [pscustomobject]@{ StatusCode = $statusCode; Success = ($statusCode -eq 201 -and $json.success -eq $true); Message = Get-SafeApiMessage -Content $content }
    } catch {
        return [pscustomobject]@{ StatusCode = 0; Success = $false; Message = Get-SafeDiagnostic -Text $_.Exception.Message }
    } finally {
        if ($response) { $response.Dispose() }
        if ($request) { $request.Dispose() }
        if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
        $passwordText = $null; $bodyText = $null; $content = $null; $json = $null
    }
}

function Invoke-UserLogin {
    param([Parameter(Mandatory)][string]$Email, [Parameter(Mandatory)][Security.SecureString]$Password)

    $pointer = [IntPtr]::Zero
    $passwordText = $null
    $bodyText = $null
    $request = $null
    $response = $null
    $contentText = $null
    try {
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Password)
        $passwordText = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
        $bodyText = @{ email = $Email; password = $passwordText } | ConvertTo-Json -Compress
        $request = [System.Net.Http.HttpRequestMessage]::new(
            [System.Net.Http.HttpMethod]::Post,
            [Uri]($ApiBaseUrl.TrimEnd("/") + "/api/v1/users/login")
        )
        $request.Content = [System.Net.Http.StringContent]::new($bodyText, [System.Text.Encoding]::UTF8, "application/json")
        $response = $script:HttpClient.SendAsync($request).GetAwaiter().GetResult()
        $contentText = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        $statusCode = [int]$response.StatusCode
        $responseJson = $null
        try { $responseJson = $contentText | ConvertFrom-Json } catch { }

        if ($statusCode -ne 200) {
            return [pscustomobject]@{
                Success = $false
                StatusCode = $statusCode
                Message = Get-SafeApiMessage -Content $contentText
                UserId = $null
                Token = $null
            }
        }

        $userId = [string]$responseJson.data.user._id
        $token = [string]$responseJson.data.token
        if ($responseJson.success -ne $true -or $userId -notmatch '^[a-fA-F0-9]{24}$' -or [string]::IsNullOrWhiteSpace($token)) {
            return [pscustomobject]@{
                Success = $false
                StatusCode = 200
                Message = "Unexpected login response: expected success, data.user._id, and data.token."
                UserId = $null
                Token = $null
            }
        }
        return [pscustomobject]@{ Success = $true; StatusCode = 200; Message = "Login succeeded."; UserId = $userId; Token = $token }
    } catch {
        return [pscustomobject]@{
            Success = $false
            StatusCode = 0
            Message = Get-SafeDiagnostic -Text $_.Exception.Message
            UserId = $null
            Token = $null
        }
    } finally {
        if ($response) { $response.Dispose() }
        if ($request) { $request.Dispose() }
        if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
        $passwordText = $null
        $bodyText = $null
        $contentText = $null
        $responseJson = $null
        $token = $null
        $userId = $null
    }
}

function Invoke-ApiRequest {
    param(
        [Parameter(Mandatory)][string]$Method,
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$Token,
        [string]$Body
    )

    $request = $null
    $response = $null
    try {
        $uri = $ApiBaseUrl.TrimEnd("/") + $Path
        $request = [System.Net.Http.HttpRequestMessage]::new(
            [System.Net.Http.HttpMethod]::new($Method), [Uri]$uri
        )
        $request.Headers.Authorization = [System.Net.Http.Headers.AuthenticationHeaderValue]::new("Bearer", $Token)
        if ($PSBoundParameters.ContainsKey("Body")) {
            $request.Content = [System.Net.Http.StringContent]::new($Body, [System.Text.Encoding]::UTF8, "application/json")
        }
        $response = $script:HttpClient.SendAsync($request).GetAwaiter().GetResult()
        $content = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        $json = $null
        try { $json = $content | ConvertFrom-Json } catch { }
        return [pscustomobject]@{
            StatusCode = [int]$response.StatusCode
            Message = Get-SafeApiMessage -Content $content
            Json = $json
        }
    } catch {
        return [pscustomobject]@{ StatusCode = 0; Message = "HTTP request did not receive a response."; Json = $null }
    } finally {
        if ($response) { $response.Dispose() }
        if ($request) { $request.Dispose() }
    }
}

function Show-HttpResult {
    param([string]$Operation, $Result, [int[]]$ExpectedStatus)
    $statusText = if ($Result.StatusCode -eq 0) { "no response" } else { "HTTP $($Result.StatusCode)" }
    $line = "$Operation - $statusText - $($Result.Message)"
    if ($ExpectedStatus -contains $Result.StatusCode) {
        Write-Host "PASS: $line"
        return $true
    }
    Write-Host "FAIL: $line"
    return $false
}

function Test-HttpReady {
    param([string]$Uri, [int]$Attempts = 20)
    for ($attempt = 0; $attempt -lt $Attempts; $attempt++) {
        try {
            $response = $script:HttpClient.GetAsync($Uri).GetAwaiter().GetResult()
            $status = [int]$response.StatusCode
            $response.Dispose()
            if ($status -ge 200 -and $status -lt 300) { return $true }
        } catch { }
        Start-Sleep -Seconds 2
    }
    return $false
}

function Get-InvitationGroupId {
    param($Invitation)
    if ($null -eq $Invitation) { return "" }
    $value = $Invitation.groupId
    if ($null -ne $value -and $null -ne $value._id) { return [string]$value._id }
    if ($null -ne $value) { return [string]$value }
    return ""
}

function Get-InvitationUserId {
    param($Invitation)
    if ($null -eq $Invitation) { return "" }
    $value = $Invitation.invitedUser
    if ($null -ne $value -and $null -ne $value._id) { return [string]$value._id }
    if ($null -ne $value) { return [string]$value }
    return ""
}

function Test-GroupHasUser {
    param($Group, [string]$UserId)
    if ($null -eq $Group -or $null -eq $Group.members) { return $false }
    foreach ($member in $Group.members) {
        $memberId = $member.userId
        if ($null -ne $memberId -and $null -ne $memberId._id) { $memberId = $memberId._id }
        if ([string]$memberId -eq $UserId) { return $true }
    }
    return $false
}

function Invoke-GrpcUserChecks {
    param([Parameter(Mandatory)][string]$Email)
    $program = @'
import grpc from "@grpc/grpc-js";
import { getUserByEmail, checkUserExists, closeUserClient } from "./src/grpc/userClient.js";
const statusName = (code) => Object.entries(grpc.status).find(([, value]) => value === code)?.[0] || "UNKNOWN";
const emit = (result) => console.log(JSON.stringify(result));
let operation = "GetUserByEmail";
try {
  const lookup = await getUserByEmail(process.env.TREKSYNC_VERIFY_EMAIL);
  if (!lookup || typeof lookup.found !== "boolean") {
    emit({ operation, responseReceived: true, responseValid: false, userFound: null, statusCode: 0, statusName: "OK", message: "GetUserByEmail returned an invalid protobuf response." });
    process.exitCode = 1;
  } else if (!lookup.found) {
    emit({ operation, responseReceived: true, responseValid: true, userFound: false, statusCode: 0, statusName: "OK", message: "USER_NOT_FOUND: User Service completed the lookup but no registered account matched this email." });
    process.exitCode = 1;
  } else if (!/^[a-fA-F0-9]{24}$/.test(lookup.user_id || "")) {
    emit({ operation, responseReceived: true, responseValid: false, userFound: true, statusCode: 0, statusName: "OK", message: "GetUserByEmail found a user but returned an invalid user_id field." });
    process.exitCode = 1;
  } else {
    operation = "CheckUserExists";
    const exists = await checkUserExists(lookup.user_id);
    emit({ operation, getUserByEmail: true, userId: lookup.user_id, responseReceived: true, responseValid: typeof exists === "boolean", userFound: true, checkUserExists: exists === true, statusCode: 0, statusName: "OK", message: exists === true ? "Both gRPC calls succeeded." : "CheckUserExists returned false for the resolved user." });
    if (exists !== true) process.exitCode = 1;
  }
} catch (error) {
  const raw = String(error.details || error.message || "gRPC call failed");
  const safe = raw.replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/gi, "[REDACTED PRIVATE KEY]").replace(/\b(?:Bearer|Basic)\s+[^\s,;]+/gi, "[REDACTED AUTHORIZATION]").replace(/\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|rediss|amqps?|memcached):\/\/[^\s"'`]+/gi, "[REDACTED CONNECTION STRING]").replace(/\b(password|passwd|pwd|token|secret|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]").replace(/\beyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/g, "[REDACTED JWT]").slice(0, 220);
  const code = Number.isInteger(error.code) ? error.code : null;
  emit({ operation, getUserByEmail: operation === "CheckUserExists", responseReceived: false, responseValid: false, userFound: operation === "CheckUserExists" ? true : null, checkUserExists: false, statusCode: code, statusName: code === null ? "CLIENT_ERROR" : statusName(code), message: safe });
  process.exitCode = 1;
} finally {
  closeUserClient();
}
'@
    $output = ($program | & docker compose @script:ComposeFiles exec -T -e "TREKSYNC_VERIFY_EMAIL=$Email" group-service node --input-type=module 2>&1 | Out-String).Trim()
    $jsonLine = @($output -split "`r?`n" | Where-Object { $_.Trim().StartsWith("{") } | Select-Object -Last 1)
    $result = $null
    if ($jsonLine.Count -gt 0) { try { $result = $jsonLine[0] | ConvertFrom-Json } catch { } }
    return [pscustomobject]@{ Result = $result; Output = $output; ExitCode = $LASTEXITCODE }
}

try {
    $preflightFailed = $false
    $script:CurrentStage = "Invocation mode"
    $gateway = [Uri]$ApiBaseUrl
    if (-not $gateway.IsAbsoluteUri -or $gateway.UserInfo -or $gateway.Query -or $gateway.Fragment -or
        ($gateway.Scheme -ne "https" -and -not ($gateway.Scheme -eq "http" -and $gateway.IsLoopback))) {
        Stop-Verification -Stage "Invocation mode" -Details "Use an HTTPS gateway or local loopback HTTP address."
    }
    if ($RunInvitationFlow -and $VerifyOnly) {
        Set-Stage "Invocation mode" "FAIL" "Choose either -VerifyOnly or -RunInvitationFlow, not both."
        $preflightFailed = $true
    } else {
        if (-not $VerifyOnly -and -not $RunInvitationFlow) { $VerifyOnly = $true }
        $modeDetails = if ($VerifyOnly) { "Read-only mode; no invitation or membership writes." } else { "Invitation flow selected; CREATE confirmation is required." }
        Set-Stage "Invocation mode" "PASS" $modeDetails
    }

    $script:CurrentStage = "Project files"
    $projectFilesOk = (Test-Path -LiteralPath ".\docker-compose.yml") -and
        (Test-Path -LiteralPath ".\docker-compose.local-mtls.yml") -and
        (Test-Path -LiteralPath ".\certs\local-dev\ca-bundle.crt")
    if ($projectFilesOk) {
        Set-Stage "Project files" "PASS" "Both Compose files and the local CA bundle exist under $((Get-Location).Path)."
    } else {
        Set-Stage "Project files" "FAIL" "Expected Compose files or CA bundle are missing. Run from D:\TrekSync and restore certs\local-dev\ca-bundle.crt."
        $preflightFailed = $true
    }

    $script:CurrentStage = "Docker executable"
    $dockerCommand = Get-Command docker -ErrorAction SilentlyContinue
    if ($dockerCommand) {
        Set-Stage "Docker executable" "PASS" "docker.exe is available on PATH."
    } else {
        Set-Stage "Docker executable" "FAIL" "docker.exe was not found. Install Docker Desktop or add its CLI directory to PATH, then open a new PowerShell window."
        Set-Stage "Docker engine" "SKIPPED" "Cannot check the engine until docker.exe is available."
        Set-Stage "Docker Compose plugin" "SKIPPED" "Cannot check Compose until docker.exe is available."
        $preflightFailed = $true
    }

    if ($dockerCommand) {
        $script:CurrentStage = "Docker engine"
        $engineOutput = (& docker info --format "{{.ServerVersion}}" 2>$null | Out-String).Trim()
        if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($engineOutput)) {
            Set-Stage "Docker engine" "PASS" "Docker Desktop engine responded."
        } else {
            Set-Stage "Docker engine" "FAIL" "Docker CLI exists but the engine did not respond. Start Docker Desktop, wait for startup to finish, then retry."
            $preflightFailed = $true
        }
        $script:CurrentStage = "Docker Compose plugin"
        $composeOutput = (& docker compose version 2>$null | Out-String).Trim()
        if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($composeOutput)) {
            Set-Stage "Docker Compose plugin" "PASS" "docker compose is available."
        } else {
            Set-Stage "Docker Compose plugin" "FAIL" "Docker CLI exists but Compose is unavailable. Update Docker Desktop or install the Compose v2 plugin."
            $preflightFailed = $true
        }
    }

    $script:CurrentStage = "GROUP_MONGO_URI"
    if ([string]::IsNullOrWhiteSpace($env:GROUP_MONGO_URI)) {
        Set-Stage "GROUP_MONGO_URI" "FAIL" "The script process cannot see GROUP_MONGO_URI. Set `$env:GROUP_MONGO_URI in this same PowerShell window before launch; a normal PowerShell variable is not inherited by powershell.exe. Its value is never displayed."
        $preflightFailed = $true
    } else {
        Set-Stage "GROUP_MONGO_URI" "PASS" "GROUP_MONGO_URI is present in this process; its value was not displayed."
    }

    $script:CurrentStage = "Local CA bundle"
    $caText = if (Test-Path -LiteralPath ".\certs\local-dev\ca-bundle.crt") { [System.IO.File]::ReadAllText((Resolve-Path ".\certs\local-dev\ca-bundle.crt")) } else { "" }
    $caCount = ([regex]::Matches($caText, "-----BEGIN CERTIFICATE-----")).Count
    if ($caCount -eq 2) {
        Set-Stage "Local CA bundle" "PASS" "Local bundle exists and contains two PEM certificates."
    } else {
        Set-Stage "Local CA bundle" "FAIL" "Expected two PEM certificates in certs\local-dev\ca-bundle.crt. Restore the local bundle; do not regenerate certificates."
        $preflightFailed = $true
    }

    $script:CurrentStage = "Compose configuration"
    $composeConfig = $null
    $configText = $null
    if ($dockerCommand -and $composeOutput -and $env:GROUP_MONGO_URI -and $projectFilesOk -and $caCount -eq 2) {
        $configText = (& docker compose @script:ComposeFiles config --format json 2>$null | Out-String)
        if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($configText)) {
            Set-Stage "Compose configuration" "FAIL" "Merged Compose validation failed. Check override syntax and that GROUP_MONGO_URI is set in this process; resolved config output was suppressed."
            $preflightFailed = $true
        } else {
            try { $composeConfig = $configText | ConvertFrom-Json } catch {
                Set-Stage "Compose configuration" "FAIL" "Compose output could not be parsed. Update Docker Compose v2 and retry."
                $preflightFailed = $true
            }
        }
        if ($composeConfig) {
            $groupConfig = $composeConfig.services.'group-service'
            $bundleMount = @($groupConfig.volumes | Where-Object {
                $_.target -eq "/app/certs/ca-bundle.crt" -and
                ([string]$_.source).Replace("\", "/").EndsWith("/certs/local-dev/ca-bundle.crt", [StringComparison]::OrdinalIgnoreCase) -and
                $_.read_only -eq $true
            })
            if ($groupConfig.environment.GRPC_CA_PATH -eq "/app/certs/ca-bundle.crt" -and
                $groupConfig.environment.NODE_ENV -eq "development" -and $bundleMount.Count -eq 1) {
                Set-Stage "Compose configuration" "PASS" "Merged config maps the read-only CA bundle and development diagnostics correctly."
            } else {
                Set-Stage "Compose configuration" "FAIL" "Merged Group Service config does not map the read-only CA bundle or NODE_ENV=development. Correct docker-compose.local-mtls.yml."
                $preflightFailed = $true
            }
        }
    } else {
        Set-Stage "Compose configuration" "SKIPPED" "Requires Docker, Compose, GROUP_MONGO_URI, both Compose files, and a valid CA bundle. Review the named prerequisite rows."
    }

    if ($preflightFailed) {
        $script:CurrentStage = "Prerequisites"
        Set-Stage "Prerequisites" "FAIL" "One or more named prerequisites failed. No service operation or database write was attempted; see each FAIL/SKIPPED row."
        throw "Prerequisite checks failed."
    }
    Set-Stage "Prerequisites" "PASS" "All named prerequisites passed."
    $composeConfig = $null
    $configText = $null

    $script:CurrentStage = "PowerShell HTTP client"
    try {
        Add-Type -AssemblyName System.Net.Http -ErrorAction Stop
        $handler = [System.Net.Http.HttpClientHandler]::new()
        $handler.AllowAutoRedirect = $false
        $script:HttpClient = [System.Net.Http.HttpClient]::new($handler)
        Set-Stage "PowerShell HTTP client" "PASS" "System.Net.Http loaded and HttpClient initialized."
    } catch {
        Set-Stage "PowerShell HTTP client" "FAIL" "Could not load System.Net.Http. Use Windows PowerShell 5.1 or PowerShell 7 with .NET HttpClient available."
        Set-Stage "Prerequisites" "FAIL" "The PowerShell HTTP client prerequisite failed; no service operation was attempted."
        throw "HTTP client prerequisite failed."
    }

    if ($RecreateGroupService) {
        $script:CurrentStage = "MongoDB/User/Group containers"
        $runningBefore = & docker compose @script:ComposeFiles ps --status running --services 2>$null
        if ($LASTEXITCODE -ne 0 -or @($runningBefore) -notcontains "mongodb" -or @($runningBefore) -notcontains "user-service") {
            Stop-Verification -Stage "MongoDB/User/Group containers" -Details "MongoDB and User Service must already be running; Group Service was not recreated."
        }
        & docker compose @script:ComposeFiles up -d --build --no-deps group-service 2>$null | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Stop-Verification -Stage "MongoDB/User/Group containers" -Details "Group Service rebuild/recreation failed."
        }
    }

    $script:CurrentStage = "MongoDB/User/Group containers"
    $running = & docker compose @script:ComposeFiles ps --status running --services 2>$null
    if ($LASTEXITCODE -ne 0 -or @($running) -notcontains "mongodb" -or
        @($running) -notcontains "user-service" -or @($running) -notcontains "group-service") {
        Stop-Verification -Stage "MongoDB/User/Group containers" -Details "MongoDB, User Service, and Group Service must all be running."
    }
    $containerDetails = if ($RecreateGroupService) { "Only Group Service was rebuilt/recreated; all three services are running." } else { "All three services are running; no container was recreated." }
    Set-Stage "MongoDB/User/Group containers" "PASS" $containerDetails

    $script:CurrentStage = "MongoDB replica set"
    $mongoCommand = 'mongosh --quiet --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --eval ''const h=db.hello(); const p=db.adminCommand({ping:1}); print(JSON.stringify({ok:p.ok, replicaSet:h.setName}))'''
    $mongoReady = $false
    for ($attempt = 0; $attempt -lt 15; $attempt++) {
        $mongoOutput = (& docker compose @script:ComposeFiles exec -T mongodb sh -lc $mongoCommand 2>$null | Out-String).Trim()
        if ($LASTEXITCODE -eq 0) {
            try {
                $mongoStatus = $mongoOutput | ConvertFrom-Json
                if ($mongoStatus.ok -eq 1 -and $mongoStatus.replicaSet -eq "rs0") { $mongoReady = $true; break }
            } catch { }
        }
        Start-Sleep -Seconds 2
    }
    if (-not $mongoReady) {
        Stop-Verification -Stage "MongoDB replica set" -Details "MongoDB ping or replica set rs0 verification failed."
    }
    Set-Stage "MongoDB replica set" "PASS" "MongoDB ping succeeded and replica set is rs0."

    $script:CurrentStage = "User Service HTTP readiness"
    if (-not (Test-HttpReady -Uri "http://localhost:3001/")) {
        Stop-Verification -Stage "User Service HTTP readiness" -Details "User Service HTTP endpoint did not become ready on port 3001."
    }
    Set-Stage "User Service HTTP readiness" "PASS" "User Service HTTP responded on port 3001."
    $script:CurrentStage = "Group Service startup"
    if (-not (Test-HttpReady -Uri "http://localhost:3003/api/health")) {
        Stop-Verification -Stage "Group Service startup" -Details "Group Service HTTP did not become ready on host port 3003."
    }

    $startupLogs = (& docker compose @script:ComposeFiles logs --no-color group-service 2>$null | Out-String)
    $mongoLogOk = $startupLogs.Contains("MongoDB connection ready")
    $httpLogOk = $startupLogs.Contains("Group Service HTTP server running on port 3002")
    $grpcLogOk = $startupLogs.Contains("Group Service gRPC server listening on port 50052")
    if (-not ($mongoLogOk -and $httpLogOk -and $grpcLogOk)) {
        Stop-Verification -Stage "Group Service startup" -Details "Group Service HTTP, gRPC, or MongoDB startup log confirmation is missing."
    }
    Set-Stage "Group Service startup" "PASS" "Group Service HTTP 3002, gRPC 50052, and MongoDB startup were confirmed."

    $script:CurrentStage = "Outbound gRPC CA bundle mount"
    $mountCheckProgram = 'const fs=require("node:fs"); const p=process.env.GRPC_CA_PATH; let n=0; let readError=null; try { n=(fs.readFileSync(p,"utf8").match(/-----BEGIN CERTIFICATE-----/g)||[]).length } catch (error) { readError=error.code||"READ_FAILED" } console.log(JSON.stringify({pathConfigured:p==="/app/certs/ca-bundle.crt",development:process.env.NODE_ENV==="development",certificateCount:n,readError}));'
    $mountOutput = ($mountCheckProgram | & docker compose @script:ComposeFiles exec -T group-service node 2>&1 | Out-String).Trim()
    $mountExitCode = $LASTEXITCODE
    $mountOk = $false
    $mountState = $null
    if ($mountExitCode -eq 0) {
        $jsonLine = @($mountOutput -split "`r?`n" | Where-Object { $_.Trim().StartsWith("{") } | Select-Object -Last 1)
        if ($jsonLine.Count -gt 0) {
            try { $mountState = $jsonLine[0] | ConvertFrom-Json } catch { }
        }
        $mountOk = $mountState -and $mountState.development -and $mountState.pathConfigured -and $mountState.certificateCount -eq 2
    }
    if (-not $mountOk) {
        if ($mountExitCode -ne 0) {
            $mountDiagnostic = Get-SafeDiagnostic -Text $mountOutput
            Stop-Verification -Stage "Outbound gRPC CA bundle mount" -Details "Node stdin verification failed (exit $mountExitCode): $mountDiagnostic Check that Node is available in the Group Service image and retry."
        }
        if (-not $mountState) {
            Stop-Verification -Stage "Outbound gRPC CA bundle mount" -Details "Node returned no parseable JSON result. Confirm the container has Node.js and retry the verification."
        }
        Stop-Verification -Stage "Outbound gRPC CA bundle mount" -Details "Node check result: pathConfigured=$($mountState.pathConfigured), development=$($mountState.development), certificateCount=$($mountState.certificateCount), readError=$($mountState.readError). Check GRPC_CA_PATH and the read-only CA bundle mount."
    }
    Set-Stage "Outbound gRPC CA bundle mount" "PASS" "Running Group Service reads the two-certificate bundle at GRPC_CA_PATH."

    $ownerEmail = $null
    $ownerSecure = $null
    $inviteeSecure = $null
    $ownerToken = $null
    $inviteeToken = $null
    $registrationPassword = $null
    $ownerLogin = $null
    $inviteeLogin = $null
    if ($VerifyOnly) {
        $InviteeEmail = Read-Host "Existing registered invitee email"
        if ([string]::IsNullOrWhiteSpace($InviteeEmail)) {
            Stop-Verification -Stage "GetUserByEmail gRPC" -Details "Invitee email was empty. Enter an existing registered email and retry."
        }
    } else {
        $script:CurrentStage = "Account separation"
        $ownerEmail = Read-Host "Group owner email"
        if ([string]::IsNullOrWhiteSpace($ownerEmail)) {
            Stop-Verification -Stage "Owner account login" -Details "Owner email was empty. Enter the existing group owner's registered email."
        }
        $ownerSecure = Read-Host "Group owner password" -AsSecureString
        if ($ownerSecure.Length -eq 0) {
            Stop-Verification -Stage "Owner account login" -Details "Owner password input was empty. Re-run and enter it at the hidden prompt."
        }
        $InviteeEmail = Read-Host "Invitee email"
        if ([string]::IsNullOrWhiteSpace($InviteeEmail)) {
            Stop-Verification -Stage "Invitee account login" -Details "Invitee email was empty. Enter the existing invitee's registered email."
        }
        if ([string]::Equals($ownerEmail.Trim(), $InviteeEmail.Trim(), [StringComparison]::OrdinalIgnoreCase)) {
            Stop-Verification -Stage "Account separation" -Details "Owner and invitee emails must identify different registered accounts."
        }
    }

    $script:CurrentStage = "GetUserByEmail gRPC"
    $grpcAttempt = Invoke-GrpcUserChecks -Email $InviteeEmail.Trim()
    $grpcOutput = $grpcAttempt.Output
    $grpcResult = $grpcAttempt.Result
    if ($null -eq $grpcResult) {
        $grpcDiagnostic = if ([string]::IsNullOrWhiteSpace($grpcOutput)) { "Node produced no output." } else { Get-SafeDiagnostic -Text $grpcOutput }
        Stop-Verification -Stage "GetUserByEmail gRPC" -Details "GetUserByEmail verification did not return structured JSON. Node/compose diagnostic: $grpcDiagnostic"
    }
    if ($grpcResult.operation -eq "GetUserByEmail" -and $grpcResult.responseReceived -and $grpcResult.responseValid -and $grpcResult.userFound -eq $false -and $RunInvitationFlow) {
        $script:CurrentStage = "Invitee registration"
        Write-Host "USER_NOT_FOUND: User Service returned a valid lookup response but no account matched the invitee email."
        $registrationConsent = Read-Host "Type REGISTER to create a new test user through User Service (anything else skips)"
        if ($registrationConsent -cne "REGISTER") {
            Set-Stage "Invitee registration" "SKIPPED" "Registration was not explicitly confirmed; no user was created."
            Stop-Verification -Stage "GetUserByEmail gRPC" -Details (Get-GrpcFailureMessage -Result $grpcResult)
        }
        $registrationName = Read-Host "New test user name"
        $registrationEmail = Read-Host "New test user email"
        $registrationPhone = Read-Host "New test user phone"
        $registrationPassword = Read-Host "New test user password" -AsSecureString
        $inputError = Test-RegistrationInput -Name $registrationName -Email $registrationEmail -Phone $registrationPhone -Password $registrationPassword
        if ($inputError) {
            if ($registrationPassword) { $registrationPassword.Dispose() }
            Stop-Verification -Stage "Invitee registration" -Details "$inputError No registration request was sent."
        }
        $registrationResult = Invoke-UserRegistration -Name $registrationName -Email $registrationEmail -Phone $registrationPhone -Password $registrationPassword
        $registrationPassword.Dispose()
        $registrationPassword = $null
        $InviteeEmail = $registrationEmail.Trim()
        $grpcAttempt = Invoke-GrpcUserChecks -Email $InviteeEmail
        $grpcOutput = $grpcAttempt.Output
        $grpcResult = $grpcAttempt.Result
        if ($null -eq $grpcResult) {
            $grpcDiagnostic = if ([string]::IsNullOrWhiteSpace($grpcOutput)) { "Node produced no output." } else { Get-SafeDiagnostic -Text $grpcOutput }
            Stop-Verification -Stage "GetUserByEmail gRPC" -Details "Post-registration gRPC verification returned no structured result. $grpcDiagnostic"
        }
        if (-not $grpcResult.getUserByEmail) {
            $registrationNote = if ($registrationResult.StatusCode -eq 409) { Get-RegistrationFailureReason -StatusCode 409 -Message $registrationResult.Message } elseif (-not $registrationResult.Success) { Get-RegistrationFailureReason -StatusCode $registrationResult.StatusCode -Message $registrationResult.Message } else { "Registration returned HTTP 201, but live lookup did not confirm the account." }
            Stop-Verification -Stage "GetUserByEmail gRPC" -Details "$registrationNote Follow-up: $(Get-GrpcFailureMessage -Result $grpcResult)"
        }
        Set-Stage "Invitee registration" "PASS" $(if ($registrationResult.Success) { "Registration returned HTTP 201 and both gRPC checks verified the new user." } else { "Registration reported a conflict, but live lookup confirmed the email account; no existing account was overwritten." })
    } elseif ($RunInvitationFlow) {
        Set-Stage "Invitee registration" "SKIPPED" "Invitee already resolved through gRPC; no registration was attempted."
    } else {
        Set-Stage "Invitee registration" "SKIPPED" "Read-only verification never creates user accounts."
    }
    if (-not $grpcResult.getUserByEmail) {
        Stop-Verification -Stage "GetUserByEmail gRPC" -Details (Get-GrpcFailureMessage -Result $grpcResult)
    }
    Set-Stage "GetUserByEmail gRPC" "PASS" "Live mTLS lookup succeeded; user identity retained only in memory."
    if (-not $grpcResult.checkUserExists) {
        $checkMessage = if ($grpcResult.operation -eq "CheckUserExists") { Get-GrpcFailureMessage -Result $grpcResult } else { "CheckUserExists did not return a structured result after GetUserByEmail succeeded." }
        Stop-Verification -Stage "CheckUserExists gRPC" -Details $checkMessage
    }
    Set-Stage "CheckUserExists gRPC" "PASS" "Live mTLS user existence check succeeded."

    if ($VerifyOnly) {
        Set-Stage "Owner account login" "SKIPPED" "Read-only mode does not request credentials or call the login endpoint."
        Set-Stage "Invitee account login" "SKIPPED" "Read-only mode uses gRPC mTLS only."
        Set-Stage "Account separation" "SKIPPED" "No account credentials are requested in read-only mode."
        Set-Stage "Existing invitation guard" "SKIPPED" "Read-only gRPC verification does not inspect or change invitations."
        Set-Stage "Invitation creation" "SKIPPED" "-VerifyOnly never creates an invitation."
        Set-Stage "Pending invitation retrieval" "SKIPPED" "-VerifyOnly does not require JWT authentication."
        Set-Stage "Invitation acceptance" "SKIPPED" "-VerifyOnly never changes invitation state."
        Set-Stage "Persisted group membership" "SKIPPED" "-VerifyOnly does not require JWT authentication or modify membership."
    } else {
        $script:CurrentStage = "Owner account login"
        $ownerLogin = Invoke-UserLogin -Email $ownerEmail.Trim() -Password $ownerSecure
        if (-not $ownerLogin.Success) {
            Stop-Verification -Stage "Owner account login" -Details (Get-LoginFailureReason -StatusCode $ownerLogin.StatusCode -Message $ownerLogin.Message)
        }
        $ownerToken = $ownerLogin.Token
        $ownerUserId = $ownerLogin.UserId
        Set-Stage "Owner account login" "PASS" "Owner login succeeded; JWT retained in memory only."
        $ownerLogin = $null
        $ownerSecure.Dispose()
        $ownerSecure = $null

        $script:CurrentStage = "Invitee account login"
        $inviteeSecure = Read-Host "Invitee password" -AsSecureString
        if ($inviteeSecure.Length -eq 0) {
            Stop-Verification -Stage "Invitee account login" -Details "Invitee password input was empty. Re-run and enter it at the hidden prompt."
        }
        $inviteeLogin = Invoke-UserLogin -Email $InviteeEmail.Trim() -Password $inviteeSecure
        if (-not $inviteeLogin.Success) {
            Stop-Verification -Stage "Invitee account login" -Details (Get-LoginFailureReason -StatusCode $inviteeLogin.StatusCode -Message $inviteeLogin.Message)
        }
        $inviteeToken = $inviteeLogin.Token
        $inviteeUserId = $inviteeLogin.UserId
        Set-Stage "Invitee account login" "PASS" "Invitee login succeeded; JWT retained in memory only."
        $inviteeLogin = $null
        $inviteeSecure.Dispose()
        $inviteeSecure = $null

        $script:CurrentStage = "Account separation"
        if (-not (Test-DifferentLoginAccounts -OwnerId $ownerUserId -InviteeId $inviteeUserId)) {
            Stop-Verification -Stage "Account separation" -Details "Owner and invitee login responses identify the same account or returned invalid user IDs. Use two different registered accounts."
        }
        if (-not [string]::Equals($inviteeUserId, [string]$grpcResult.userId, [StringComparison]::OrdinalIgnoreCase)) {
            Stop-Verification -Stage "Account separation" -Details "Invitee login identity did not match the GetUserByEmail gRPC result. Confirm the invitee email and retry."
        }
        Set-Stage "Account separation" "PASS" "Owner and invitee are distinct; invitee login matches the gRPC email lookup."

        $script:CurrentStage = "Group owner authorization"
        $ownerGroup = Invoke-ApiRequest -Method "GET" -Path "/api/groups/$GroupId" -Token $ownerToken
        if ($ownerGroup.StatusCode -ne 200) {
            Stop-Verification -Stage "Group owner authorization" -Details "Authenticated owner could not retrieve the target group: HTTP $($ownerGroup.StatusCode) - $($ownerGroup.Message). Rerun with -GroupId <authorized-group-id> for a group this account belongs to; ownership is not changed and this script does not create groups."
        }
        $ownerRole = Get-GroupRoleForUser -Group $ownerGroup.Json.data -UserId $ownerUserId
        if ($ownerRole -notin @("owner", "admin")) {
            Stop-Verification -Stage "Group owner authorization" -Details "Owner/group mismatch: authenticated account is not an owner or admin of group $GroupId. Rerun with -GroupId <authorized-group-id> for a group this account can manage; no ownership changes or group creation were attempted."
        }
        Set-Stage "Group owner authorization" "PASS" "Authenticated account is a group $ownerRole and can invite members."

        $inviteeAlreadyMember = Test-GroupHasUser -Group $ownerGroup.Json.data -UserId $grpcResult.userId
        $groupMemberCount = @($ownerGroup.Json.data.members).Count
        $groupMaximum = [int]$ownerGroup.Json.data.maxMembers
        if (-not $inviteeAlreadyMember -and $groupMaximum -gt 0 -and $groupMemberCount -ge $groupMaximum) {
            Set-Stage "Group capacity" "FAIL" "Group has reached capacity ($groupMemberCount/$groupMaximum); no invitation was created."
            Stop-Verification -Stage "Group capacity" -Details "Group is full; select an authorized group with available capacity."
        }
        Set-Stage "Group capacity" "PASS" $(if ($inviteeAlreadyMember) { "Invitee is already a member; capacity does not need to be consumed." } else { "Group has capacity ($groupMemberCount/$groupMaximum members)." })

    $script:CurrentStage = "Pending invitation retrieval"
    $pendingPath = "/api/groups/invitations/pending"
    $pendingResult = Invoke-ApiRequest -Method "GET" -Path $pendingPath -Token $inviteeToken
    if (-not (Show-HttpResult -Operation "Pending invitation retrieval" -Result $pendingResult -ExpectedStatus @(200))) {
        Stop-Verification -Stage "Pending invitation retrieval" -Details "GET pending invitations failed: HTTP $($pendingResult.StatusCode) - $($pendingResult.Message)"
    }
    $pendingItems = @($pendingResult.Json.data)
        $existingPending = @($pendingItems | Where-Object {
        (Get-InvitationGroupId -Invitation $_) -eq $GroupId -and $_.status -eq "pending"
    })
    Set-Stage "Pending invitation retrieval" "PASS" "GET pending invitations returned HTTP 200."

    if ($existingPending.Count -gt 0) {
        Set-Stage "Existing invitation guard" "PASS" "Existing pending invitation detected; no duplicate was created."
        Set-Stage "Invitation creation" "SKIPPED" "Stopped safely because a matching pending invitation already exists."
        if ($inviteeAlreadyMember) {
            Set-Stage "Invitation acceptance" "SKIPPED" "Invitee is already a group member; existing pending invitation was left unchanged."
            Set-Stage "Persisted group membership" "PASS" "Authenticated group details confirm the invitee is already a member."
        } else {
            $existingInvitationId = [string]$existingPending[0]._id
            if ($existingPending.Count -ne 1 -or $existingInvitationId -notmatch '^[a-fA-F0-9]{24}$' -or
                (Get-InvitationUserId -Invitation $existingPending[0]) -ne [string]$grpcResult.userId) {
                Stop-Verification -Stage "Existing invitation guard" -Details "Cannot verify a single pending invitation for this invitee."
            }
            $existingConsent = Read-Host "Existing pending invitation found. Type ACCEPT to accept invitation $existingInvitationId (anything else leaves it unchanged)"
            if ($existingConsent -cne "ACCEPT") {
                Set-Stage "Invitation acceptance" "SKIPPED" "Existing invitation was left unchanged because ACCEPT was not confirmed."
                Set-Stage "Persisted group membership" "SKIPPED" "Existing invitation was not accepted."
            } else {
                $acceptBody = @{ status = "accepted" } | ConvertTo-Json -Compress
                $acceptResult = Invoke-ApiRequest -Method "PATCH" -Path "/api/groups/invitations/$existingInvitationId/respond" -Token $inviteeToken -Body $acceptBody
                if (-not (Show-HttpResult -Operation "Existing invitation acceptance" -Result $acceptResult -ExpectedStatus @(200))) {
                    Stop-Verification -Stage "Invitation acceptance" -Details "Existing invitation acceptance failed: HTTP $($acceptResult.StatusCode) - $($acceptResult.Message)"
                }
                if ([string]$acceptResult.Json.data.status -ne "accepted") {
                    Stop-Verification -Stage "Invitation acceptance" -Details "API returned HTTP 200 but did not confirm accepted invitation status."
                }
                Set-Stage "Invitation acceptance" "PASS" "Explicitly authorized existing invitation was accepted."
                $freshGroup = Invoke-ApiRequest -Method "GET" -Path "/api/groups/$GroupId" -Token $inviteeToken
                $persistedGroup = Invoke-ApiRequest -Method "GET" -Path "/api/groups/$GroupId" -Token $inviteeToken
                if ($freshGroup.StatusCode -ne 200 -or $persistedGroup.StatusCode -ne 200 -or
                    -not (Test-GroupHasUser -Group $freshGroup.Json.data -UserId $grpcResult.userId) -or
                    -not (Test-GroupHasUser -Group $persistedGroup.Json.data -UserId $grpcResult.userId)) {
                    Stop-Verification -Stage "Persisted group membership" -Details "Fresh group reads did not confirm the accepted invitee as a persisted member."
                }
                Set-Stage "Persisted group membership" "PASS" "Two fresh group API reads confirm persisted membership."
            }
        }
    } else {
        $script:CurrentStage = "Existing invitation guard"
        if ($inviteeAlreadyMember) {
            Set-Stage "Existing invitation guard" "PASS" "Invitee is already a group member; no invitation was created."
            Set-Stage "Invitation creation" "SKIPPED" "Invitee is already a member."
            Set-Stage "Invitation acceptance" "SKIPPED" "Invitee is already a member."
            Set-Stage "Persisted group membership" "PASS" "Owner group details confirm persisted membership."
        } else {
            Set-Stage "Existing invitation guard" "PASS" "No matching pending invitation or existing membership was found."
            $confirmation = Read-Host "Type CREATE to create one invitation"
            if ($confirmation -cne "CREATE") {
                Set-Stage "Invitation creation" "SKIPPED" "Creation was not confirmed."
                Set-Stage "Invitation acceptance" "SKIPPED" "No invitation was created."
                Set-Stage "Persisted group membership" "SKIPPED" "No invitation was created."
            } else {
                $script:CurrentStage = "Invitation creation"
                $body = @{ email = $InviteeEmail } | ConvertTo-Json -Compress
                $createResult = Invoke-ApiRequest -Method "POST" -Path "/api/groups/$GroupId/invitations" -Token $ownerToken -Body $body
                if (-not (Show-HttpResult -Operation "Invitation creation" -Result $createResult -ExpectedStatus @(201))) {
                    Stop-Verification -Stage "Invitation creation" -Details "Invitation creation failed: HTTP $($createResult.StatusCode) - $($createResult.Message)"
                }
                Set-Stage "Invitation creation" "PASS" "POST invitation returned HTTP 201."
                $invitationId = [string]$createResult.Json.data._id
                if ($invitationId -notmatch '^[a-fA-F0-9]{24}$') {
                    Stop-Verification -Stage "Invitation creation" -Details "HTTP 201 response did not contain an invitation ID."
                }

                $script:CurrentStage = "Pending invitation retrieval"
                $pendingAfterCreate = Invoke-ApiRequest -Method "GET" -Path $pendingPath -Token $inviteeToken
                $pendingMatch = @($pendingAfterCreate.Json.data | Where-Object {
                    [string]$($_._id) -eq $invitationId -and
                    (Get-InvitationGroupId -Invitation $_) -eq $GroupId -and
                    (Get-InvitationUserId -Invitation $_) -eq [string]$grpcResult.userId
                })
                if ($pendingAfterCreate.StatusCode -ne 200 -or $pendingMatch.Count -ne 1 -or $pendingMatch[0].status -ne "pending") {
                    Stop-Verification -Stage "Pending invitation retrieval" -Details "Created invitation was not found as pending: HTTP $($pendingAfterCreate.StatusCode) - $($pendingAfterCreate.Message)"
                }
                Set-Stage "Pending invitation retrieval" "PASS" "Invitee pending list contains the new invitation."

                $script:CurrentStage = "Invitation acceptance"
                $acceptConsent = Read-Host "Type ACCEPT to accept the new invitation (anything else leaves it pending)"
                if ($acceptConsent -cne "ACCEPT") {
                    Set-Stage "Invitation acceptance" "SKIPPED" "New invitation was left pending because ACCEPT was not confirmed."
                    Set-Stage "Persisted group membership" "SKIPPED" "New invitation was not accepted."
                } else {
                    $acceptBody = @{ status = "accepted" } | ConvertTo-Json -Compress
                    $acceptResult = Invoke-ApiRequest -Method "PATCH" -Path "/api/groups/invitations/$invitationId/respond" -Token $inviteeToken -Body $acceptBody
                    if (-not (Show-HttpResult -Operation "Invitation acceptance" -Result $acceptResult -ExpectedStatus @(200))) {
                        Stop-Verification -Stage "Invitation acceptance" -Details "Invitation acceptance failed: HTTP $($acceptResult.StatusCode) - $($acceptResult.Message)"
                    }
                    if ([string]$acceptResult.Json.data.status -ne "accepted") {
                        Stop-Verification -Stage "Invitation acceptance" -Details "API returned HTTP 200 but did not confirm accepted invitation status."
                    }
                    Set-Stage "Invitation acceptance" "PASS" "PATCH invitation response returned HTTP 200."

                    $script:CurrentStage = "Persisted group membership"
                    $firstGroupRead = Invoke-ApiRequest -Method "GET" -Path "/api/groups/$GroupId" -Token $inviteeToken
                    $freshGroupRead = Invoke-ApiRequest -Method "GET" -Path "/api/groups/$GroupId" -Token $inviteeToken
                    if ($firstGroupRead.StatusCode -ne 200 -or $freshGroupRead.StatusCode -ne 200 -or
                        -not (Test-GroupHasUser -Group $firstGroupRead.Json.data -UserId $grpcResult.userId) -or
                        -not (Test-GroupHasUser -Group $freshGroupRead.Json.data -UserId $grpcResult.userId)) {
                        Stop-Verification -Stage "Persisted group membership" -Details "Two fresh group reads did not confirm accepted invitee membership."
                    }
                    Set-Stage "Persisted group membership" "PASS" "Two fresh group API reads confirm invitee membership persisted."
                }
            }
        }
    }
    }
} catch {
    if (-not ($script:Stages.Values | Where-Object { $_.Status -eq "FAIL" })) {
        $diagnostic = Get-SafeDiagnostic -Text $_.Exception.Message
        Set-Stage -Name $script:CurrentStage -Status "FAIL" -Details "$diagnostic Check the named stage's configuration and retry; sensitive values were suppressed."
    }
    foreach ($name in $stageNames) {
        if ($script:Stages[$name].Status -eq "SKIPPED" -and $script:Stages[$name].Details -eq "Not run") {
            $script:Stages[$name] = [pscustomobject]@{
                Status = "SKIPPED"
                Details = "Not run because $script:CurrentStage did not pass."
            }
        }
    }
} finally {
    if ($script:HttpClient) { $script:HttpClient.Dispose() }
    if ($inviteeSecure) { $inviteeSecure.Dispose() }
    if ($ownerSecure) { $ownerSecure.Dispose() }
    if ($registrationPassword) { $registrationPassword.Dispose() }
    $ownerLogin = $null
    $inviteeLogin = $null
    $inviteeToken = $null
    $ownerToken = $null
    $ownerUserId = $null
    $inviteeUserId = $null
    $ownerEmail = $null
    $InviteeEmail = $null
}

Write-Host "`nTrekSync Group Invitation Verification"
foreach ($name in $stageNames) {
    $result = $script:Stages[$name]
    Write-Host ("{0,-34} {1,-7} {2}" -f $name, $result.Status, $result.Details)
}
if ($script:Stages.Values | Where-Object { $_.Status -eq "FAIL" }) { exit 1 }
exit 0
