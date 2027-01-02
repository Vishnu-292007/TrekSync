$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$scriptPath = Join-Path $projectRoot "scripts\verify-group-invitations.ps1"
$source = [System.IO.File]::ReadAllText($scriptPath)
$tokens = $null
$parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseFile($scriptPath, [ref]$tokens, [ref]$parseErrors)

if ($parseErrors.Count -gt 0) {
    throw "Verification script has PowerShell syntax errors."
}
Write-Host "PASS: PowerShell syntax"

$requiredChecks = @(
    "Get-Command docker",
    "docker info --format",
    "docker compose version",
    "GROUP_MONGO_URI",
    "ca-bundle.crt",
    "Add-Type -AssemblyName System.Net.Http",
    "Set-Stage -Name `$script:CurrentStage -Status `"FAIL`"",
    "function Invoke-UserLogin",
    "/api/v1/users/login",
    "responseJson.data.token",
    "Read-Host `"Group owner password`" -AsSecureString",
    "Read-Host `"Invitee password`" -AsSecureString",
    "Test-DifferentLoginAccounts",
    "`$ownerSecure.Length -eq 0",
    "`$inviteeSecure.Length -eq 0",
    "`$passwordText = `$null",
    "`$ownerToken = `$null",
    "`$inviteeToken = `$null"
)
foreach ($check in $requiredChecks) {
    if (-not $source.Contains($check)) {
        throw "Missing required preflight or diagnostic guard: $check"
    }
}
Write-Host "PASS: Named prerequisite and stage-aware error guards"

if ($source.Contains('Read-Host "Existing invitee JWT"') -or $source.Contains('Read-Host "Existing group owner JWT"')) {
    throw "Script must obtain tokens from login and must not prompt for JWTs."
}
if (-not $source.Contains('if ($VerifyOnly) {') -or
    -not $source.Contains('Read-only mode does not request credentials or call the login endpoint.') -or
    -not $source.Contains('Live mTLS lookup succeeded')) {
    throw "Read-only mode must perform the mTLS checks without requesting login credentials."
}
if ($source.IndexOf('Invoke-GrpcUserChecks -Email $InviteeEmail.Trim()') -gt $source.IndexOf('Invoke-UserLogin -Email')) {
    throw "Direct gRPC verification must occur before full-flow logins."
}
if ($source -match '(?im)^\s*Write-(?:Host|Output|Information|Verbose|Debug).*\$(?:ownerToken|inviteeToken|passwordText|bodyText)') {
    throw "Authentication material must never be written to an output stream."
}
Write-Host "PASS: Read-only mode, automatic login, missing credentials, and non-logging token handling guards"

if (-not $source.Contains('$mountCheckProgram | & docker compose @script:ComposeFiles exec -T group-service node') -or
    $source.Contains('node -e $mountCheckProgram')) {
    throw "CA bundle verification must send its JavaScript on stdin, not through node -e."
}
$mountAssignment = $ast.FindAll({
    param($node)
    $node -is [System.Management.Automation.Language.AssignmentStatementAst] -and
        $node.Left -is [System.Management.Automation.Language.VariableExpressionAst] -and
        $node.Left.VariablePath.UserPath -eq "mountCheckProgram"
}, $true) | Select-Object -First 1
$mountStringAst = $null
if ($mountAssignment) {
    $mountStringAst = $mountAssignment.Right.FindAll({
        param($node)
        $node -is [System.Management.Automation.Language.StringConstantExpressionAst]
    }, $true) | Select-Object -First 1
}
if (-not $mountStringAst) {
    throw "Could not extract the CA bundle Node program for the quoting regression test."
}
$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCommand) { throw "Node.js is required to run the CA bundle command regression test." }
$bundlePath = (Resolve-Path (Join-Path $projectRoot "certs\local-dev\ca-bundle.crt")).Path
$bundlePathForJs = $bundlePath.Replace("\", "/")
$mountProgramForTest = $mountStringAst.Value.Replace("/app/certs/ca-bundle.crt", $bundlePathForJs)
$oldCaPath = $env:GRPC_CA_PATH
$oldNodeEnv = $env:NODE_ENV
try {
    $env:GRPC_CA_PATH = $bundlePathForJs
    $env:NODE_ENV = "development"
    $mountOutput = ($mountProgramForTest | & node 2>&1 | Out-String).Trim()
    $mountExitCode = $LASTEXITCODE
} finally {
    if ($null -eq $oldCaPath) { Remove-Item Env:GRPC_CA_PATH -ErrorAction SilentlyContinue } else { $env:GRPC_CA_PATH = $oldCaPath }
    if ($null -eq $oldNodeEnv) { Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue } else { $env:NODE_ENV = $oldNodeEnv }
}
if ($mountExitCode -ne 0) { throw "CA bundle Node stdin command failed to execute." }
try { $mountResult = $mountOutput | ConvertFrom-Json } catch { throw "CA bundle Node stdin command did not return JSON." }
if (-not $mountResult.pathConfigured -or -not $mountResult.development -or $mountResult.certificateCount -ne 2 -or $mountResult.readError) {
    throw "CA bundle Node stdin command returned an invalid result."
}
Write-Host "PASS: CA bundle Node program executes through stdin with two certificates"

$wantedFunctions = @("Set-Stage", "Stop-Verification", "Get-SafeDiagnostic", "Get-SafeApiMessage", "Get-LoginFailureReason", "Get-GrpcFailureMessage", "Test-DifferentLoginAccounts", "Test-RegistrationInput", "Get-GroupRoleForUser", "Get-RegistrationFailureReason", "Get-InvitationGroupId", "Get-InvitationUserId")
$functionAsts = $ast.FindAll({
    param($node)
    $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and
        $wantedFunctions -contains $node.Name
}, $true)
foreach ($functionAst in $functionAsts) {
    Invoke-Expression $functionAst.Extent.Text
}
if ($functionAsts.Count -ne $wantedFunctions.Count) {
    throw "Could not load prerequisite diagnostic helpers for the regression check."
}

$script:Stages = [ordered]@{ "Docker engine" = [pscustomobject]@{ Status = "SKIPPED"; Details = "Not run" } }
$script:CurrentStage = "Prerequisites"
try {
    Stop-Verification -Stage "Docker engine" -Details "Docker Desktop did not respond; start Docker Desktop and retry."
} catch { }
if ($script:CurrentStage -ne "Docker engine" -or $script:Stages["Docker engine"].Status -ne "FAIL" -or
    $script:Stages["Docker engine"].Details -notmatch "start Docker Desktop") {
    throw "Prerequisite failures were not attributed to the correct named stage."
}
Write-Host "PASS: Prerequisite stage attribution and actionable reason"

$sample = "Bearer abc mongodb://user:password@localhost/db password=hunter2 eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature"
$safe = Get-SafeDiagnostic -Text $sample
if ($safe -match "abc|user:password|hunter2|eyJ") {
    throw "Diagnostic redaction left a sensitive value in output."
}
Write-Host "PASS: Sensitive diagnostic values are redacted"

$invalidCredentials = Get-LoginFailureReason -StatusCode 401 -Message "Invalid email or password"
$unavailable = Get-LoginFailureReason -StatusCode 503 -Message '{"message":"temporary outage"}'
$noResponse = Get-LoginFailureReason -StatusCode 0 -Message ""
$unexpected = Get-LoginFailureReason -StatusCode 200 -Message '{"message":"Unexpected login response"}'
if ($invalidCredentials -notmatch "Invalid credentials or account not registered" -or
    $unavailable -notmatch "User Service unavailable" -or
    $noResponse -notmatch "no HTTP response" -or
    $unexpected -notmatch "Unexpected User Service login response") {
    throw "Login failure categories are not reported correctly."
}
Write-Host "PASS: Login failure categories and unexpected responses"

$notFound = Get-GrpcFailureMessage -Result ([pscustomobject]@{
    operation = "GetUserByEmail"; statusCode = 0; statusName = "OK"
    responseReceived = $true; responseValid = $true; userFound = $false
    message = "USER_NOT_FOUND"
})
$tlsFailure = Get-GrpcFailureMessage -Result ([pscustomobject]@{
    operation = "GetUserByEmail"; statusCode = 14; statusName = "UNAVAILABLE"
    responseReceived = $false; responseValid = $false; userFound = $null
    message = "TLS handshake failed"
})
$badResponse = Get-GrpcFailureMessage -Result ([pscustomobject]@{
    operation = "GetUserByEmail"; statusCode = 0; statusName = "OK"
    responseReceived = $true; responseValid = $false; userFound = $true
    message = "invalid user_id"
})
$certificateFailure = Get-GrpcFailureMessage -Result ([pscustomobject]@{
    operation = "GetUserByEmail"; statusCode = 14; statusName = "UNAVAILABLE"
    responseReceived = $false; responseValid = $false; userFound = $null
    message = "CERTIFICATE_VERIFY_FAILED: unable to get local issuer certificate"
})
if ($notFound -notmatch "USER_NOT_FOUND" -or $notFound -notmatch "response received" -or
    $notFound -notmatch "/api/v1/users/register" -or $notFound -notmatch "name, email, phone, and password" -or
    $notFound -notmatch "No account was created" -or
    $tlsFailure -notmatch "14/UNAVAILABLE" -or $tlsFailure -notmatch "TLS handshake failed" -or
    $badResponse -notmatch "invalid protobuf response" -or
    $certificateFailure -notmatch "certificate verification failure indicated" -or
    $certificateFailure -notmatch "14/UNAVAILABLE") {
    throw "gRPC diagnostics do not distinguish not-found, transport, certificate, and invalid response cases."
}
Write-Host "PASS: gRPC not-found, transport, certificate, and invalid-response diagnostics"

foreach ($requiredGrpcField in @('statusName', 'responseReceived', 'responseValid', 'userFound', 'USER_NOT_FOUND', 'GetUserByEmail returned an invalid protobuf response')) {
    if (-not $source.Contains($requiredGrpcField)) { throw "Missing structured gRPC diagnostic field or branch: $requiredGrpcField" }
}
if (-not $source.Contains('$output -split "`r?`n"') -or -not $source.Contains('Select-Object -Last 1')) {
    throw "gRPC JSON parsing must tolerate non-JSON Docker diagnostics and select the final structured result."
}
Write-Host "PASS: gRPC result parsing and structured operation fields"

if (-not (Test-DifferentLoginAccounts -OwnerId "507f1f77bcf86cd799439011" -InviteeId "507f191e810c19729de860ea") -or
    (Test-DifferentLoginAccounts -OwnerId "507f1f77bcf86cd799439011" -InviteeId "507F1F77BCF86CD799439011") -or
    (Test-DifferentLoginAccounts -OwnerId "invalid" -InviteeId "507f191e810c19729de860ea")) {
    throw "Owner/invitee identity separation check failed."
}
Write-Host "PASS: Owner and invitee account separation"

$validPassword = ConvertTo-SecureString "not-a-real-password" -AsPlainText -Force
if ((Test-RegistrationInput -Name "  " -Email "new@example.com" -Phone "+15550000000" -Password $validPassword) -notmatch "Name is required" -or
    (Test-RegistrationInput -Name "Test User" -Email "invalid" -Phone "+15550000000" -Password $validPassword) -notmatch "valid email" -or
    (Test-RegistrationInput -Name "Test User" -Email "new@example.com" -Phone " " -Password $validPassword) -notmatch "Phone is required" -or
    (Test-RegistrationInput -Name "Test User" -Email "new@example.com" -Phone "+15550000000" -Password (ConvertTo-SecureString "short" -AsPlainText -Force)) -notmatch "at least 8") {
    throw "Registration input validation does not match the User Service model contract."
}
if (Test-RegistrationInput -Name "Test User" -Email "new@example.com" -Phone "+15550000000" -Password $validPassword) {
    throw "Valid registration input was rejected."
}
$validPassword.Dispose()
Write-Host "PASS: Registration input validation"

$duplicateEmailOrPhone = Get-RegistrationFailureReason -StatusCode 409 -Message "User with this email or phone already exists"
if ($duplicateEmailOrPhone -notmatch "email OR phone" -or $duplicateEmailOrPhone -notmatch "will not assume") {
    throw "Registration HTTP 409 must not be interpreted as proof that email exists."
}
if ((Get-GroupRoleForUser -Group ([pscustomobject]@{ members = @([pscustomobject]@{ userId = "507f1f77bcf86cd799439011"; role = "owner" }) }) -UserId "507f1f77bcf86cd799439011") -ne "owner" -or
    (Get-GroupRoleForUser -Group ([pscustomobject]@{ members = @() }) -UserId "507f1f77bcf86cd799439011")) {
    throw "Group owner/admin authorization lookup failed."
}
if ((Get-InvitationGroupId -Invitation ([pscustomobject]@{ groupId = [pscustomobject]@{ _id = "g1" } })) -ne "g1" -or
    (Get-InvitationUserId -Invitation ([pscustomobject]@{ invitedUser = [pscustomobject]@{ _id = "u1" } })) -ne "u1") {
    throw "Invitation group and invitee identity checks failed."
}
Write-Host "PASS: Registration duplicate and group-owner authorization diagnostics"

foreach ($requiredSafety in @('Type REGISTER', 'Type CREATE', 'Type ACCEPT', 'ownerRole -notin @("owner", "admin")', 'groupMemberCount -ge $groupMaximum', 'Two fresh group API reads', 'left unchanged because ACCEPT was not confirmed', 'acceptResult.Json.data.status -ne "accepted"', 'Get-InvitationUserId -Invitation $_', 'Rerun with -GroupId <authorized-group-id>')) {
    if (-not $source.Contains($requiredSafety)) { throw "Missing workflow safety check: $requiredSafety" }
}
Write-Host "PASS: Registration, owner authorization, duplicate-invitation, acceptance, and persistence guards"

$creation = $source.IndexOf('Type CREATE')
$acceptance = $source.IndexOf('if ($acceptConsent -cne "ACCEPT")')
$patch = $source.IndexOf('"/api/groups/invitations/$invitationId/respond"')
if ($creation -lt 0 -or $acceptance -le $creation -or $patch -le $acceptance -or
    -not $source.Contains('Test-GroupHasUser -Group $freshGroup.Json.data')) {
    throw "New invitations require separate acceptance and existing invitations require both membership reads."
}
Write-Host "PASS: Separate consent and persistence checks"
