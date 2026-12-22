
#requires -Version 5.1

[CmdletBinding()]
param(
    [string]$VersionRoot = "G:\TimendeX",
    [string]$RepositoryFolder = "G:\TimendeX-GitHub-Latest",
    [string]$RemoteUrl = "https://github.com/foc-it/TimendeX.git",
    [string]$Branch = "main",
    [string]$PagesUrl = "https://foc-it.github.io/TimendeX/",
    [switch]$SkipBuild,
    [switch]$YesToAll
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$env:GIT_PAGER = "cat"
$env:PAGER = "cat"
$env:GIT_TERMINAL_PROMPT = "1"

$StartTime = Get-Date
$OriginalLocation = Get-Location
$PublishSucceeded = $false

function Show-Header {
    param([string]$Message)
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor DarkCyan
    Write-Host " $Message" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor DarkCyan
}

function Show-Info {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor Gray
}

function Show-Success {
    param([string]$Message)
    Write-Host "[ OK ] $Message" -ForegroundColor Green
}

function Show-Warning {
    param([string]$Message)
    Write-Host "[WARN] $Message" -ForegroundColor Yellow
}

function Show-Error {
    param([string]$Message)
    Write-Host "[FAIL] $Message" -ForegroundColor Red
}

function Confirm-Action {
    param(
        [string]$Message,
        [bool]$DefaultYes = $false
    )

    if ($YesToAll) {
        return $true
    }

    if ($DefaultYes) {
        $Answer = Read-Host ("{0} [Y/n]" -f $Message)

        if ([string]::IsNullOrWhiteSpace($Answer)) {
            return $true
        }

        return ($Answer -match '^(?i)y(es)?$')
    }

    $Answer = Read-Host ("{0} [y/N]" -f $Message)
    return ($Answer -match '^(?i)y(es)?$')
}

function Invoke-Git {
    param(
        [Parameter(Mandatory)]
        [string[]]$Arguments
    )

    & git @Arguments

    if ($LASTEXITCODE -ne 0) {
        throw ("Git command failed: git {0}" -f ($Arguments -join " "))
    }
}

function Invoke-Npm {
    param(
        [Parameter(Mandatory)]
        [string[]]$Arguments
    )

    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        throw "npm is not installed or unavailable in PATH."
    }

    Write-Host ""
    Show-Info ("Running npm {0}" -f ($Arguments -join " "))

    & npm @Arguments

    if ($LASTEXITCODE -ne 0) {
        throw ("npm command failed: npm {0}" -f ($Arguments -join " "))
    }
}

function Get-LatestVersion {
    param([string]$Root)

    if (-not (Test-Path -LiteralPath $Root -PathType Container)) {
        throw ("Version directory not found: {0}" -f $Root)
    }

    $Folders = @(
        Get-ChildItem -LiteralPath $Root -Directory |
        Where-Object {
            $_.Name -match '^v\d+\.\d+\.\d+$'
        } |
        ForEach-Object {
            [PSCustomObject]@{
                Name = $_.Name
                Number = [version]$_.Name.Substring(1)
                Path = $_.FullName
            }
        } |
        Sort-Object Number -Descending
    )

    if ($Folders.Count -eq 0) {
        throw "No version folders found. Expected folders such as v1.0.0."
    }

    return $Folders[0]
}

function Test-Remote {
    param(
        [string]$Actual,
        [string]$Expected
    )

    $A = $Actual.Trim().TrimEnd("/")
    $E = $Expected.Trim().TrimEnd("/")

    $A = $A -replace '\.git$', ''
    $E = $E -replace '\.git$', ''

    return [string]::Equals(
        $A,
        $E,
        [StringComparison]::OrdinalIgnoreCase
    )
}

function Get-BuildCommand {
    param([string]$PackagePath)

    if (-not (Test-Path -LiteralPath $PackagePath -PathType Leaf)) {
        return $null
    }

    try {
        $Package = Get-Content -LiteralPath $PackagePath -Raw |
            ConvertFrom-Json -ErrorAction Stop

        $ScriptsProperty = $Package.PSObject.Properties["scripts"]

        if ($null -eq $ScriptsProperty -or
            $null -eq $ScriptsProperty.Value) {
            return $null
        }

        $BuildProperty = $ScriptsProperty.Value.PSObject.Properties["build"]

        if ($null -eq $BuildProperty -or
            [string]::IsNullOrWhiteSpace([string]$BuildProperty.Value)) {
            return $null
        }

        return [string]$BuildProperty.Value
    }
    catch {
        Show-Warning ("Unable to read package.json: {0}" -f $_.Exception.Message)
        return $null
    }
}

try {

    Clear-Host

    Show-Header "TIMENDEX AUTOMATIC PUBLISHER"

    Write-Host "Repository : $RemoteUrl" -ForegroundColor White
    Write-Host "Branch     : $Branch" -ForegroundColor White
    Write-Host "Version    : Automatic detection" -ForegroundColor White
    Write-Host "Pages      : $PagesUrl" -ForegroundColor White

    # STEP 1 - REQUIREMENTS

    Show-Header "STEP 1 - CHECKING REQUIREMENTS"

    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        throw "Git is not installed."
    }

    if (-not (Get-Command robocopy -ErrorAction SilentlyContinue)) {
        throw "Robocopy is unavailable."
    }

    Show-Success "Git detected."
    Show-Success "Robocopy detected."

    # STEP 2 - DETECT VERSION

    Show-Header "STEP 2 - DETECTING VERSION"

    $SelectedVersion = Get-LatestVersion -Root $VersionRoot

    $Version = $SelectedVersion.Name
    $Source = $SelectedVersion.Path

    Write-Host ""
    Write-Host "Selected version: $Version" -ForegroundColor Green
    Write-Host "Project folder  : $Source" -ForegroundColor Cyan

    if (-not (Confirm-Action ("Publish {0}?" -f $Version) $true)) {
        Show-Warning "Publishing cancelled."
        return
    }

    # STEP 3 - PREPARE GITHUB CLONE

    Show-Header "STEP 3 - PREPARING GITHUB REPOSITORY"

    if (-not (Test-Path -LiteralPath $RepositoryFolder)) {

        $Parent = Split-Path -Parent $RepositoryFolder

        if (-not (Test-Path -LiteralPath $Parent)) {
            New-Item -ItemType Directory -Path $Parent -Force |
                Out-Null
        }

        Show-Info "Creating GitHub publishing clone..."

        & git clone $RemoteUrl $RepositoryFolder

        if ($LASTEXITCODE -ne 0) {
            throw "Git clone failed. Check that the GitHub repository exists and you have access."
        }
    }
    elseif (-not (Test-Path -LiteralPath (Join-Path $RepositoryFolder ".git") -PathType Container)) {

        $BackupFolder = "{0}.backup-{1}" -f $RepositoryFolder, (Get-Date -Format "yyyyMMdd-HHmmss")

        Show-Warning "Publishing folder exists but is not a Git repository."
        Show-Info ("Moving existing folder safely to: {0}" -f $BackupFolder)

        Move-Item -LiteralPath $RepositoryFolder -Destination $BackupFolder

        & git clone $RemoteUrl $RepositoryFolder

        if ($LASTEXITCODE -ne 0) {
            throw "Git clone failed after backing up the previous folder."
        }
    }

    Set-Location -LiteralPath $RepositoryFolder

    if (-not (Test-Path -LiteralPath ".git" -PathType Container)) {
        throw "The publishing clone was not created correctly."
    }

    # STEP 4 - VERIFY REMOTE

    Show-Header "STEP 4 - VERIFYING GITHUB REMOTE"

    $RemoteOutput = @(& git remote get-url origin 2>&1)

    if ($LASTEXITCODE -ne 0 -or $RemoteOutput.Count -eq 0) {
        throw "Could not read GitHub origin remote."
    }

    $ActualRemote = ([string]$RemoteOutput[0]).Trim()

    if (-not (Test-Remote $ActualRemote $RemoteUrl)) {
        throw ("Wrong GitHub remote detected: {0}" -f $ActualRemote)
    }

    Show-Success "Correct GitHub repository detected."

    # STEP 5 - CHECK LOCAL CHANGES

    Show-Header "STEP 5 - CHECKING LOCAL GIT STATUS"

    $ExistingChanges = @(& git status --porcelain)

    if ($LASTEXITCODE -ne 0) {
        throw "Could not check Git status."
    }

    if ($ExistingChanges.Count -gt 0) {
        Show-Warning "Existing local Git changes detected."

        $ExistingChanges | ForEach-Object {
            Write-Host $_ -ForegroundColor Yellow
        }

        throw "Publishing stopped to protect existing Git changes."
    }

    Show-Success "Publishing clone is clean."

    # STEP 6 - FETCH REMOTE

    Show-Header "STEP 6 - CHECKING GITHUB BRANCH"

    Invoke-Git -Arguments @("fetch", "origin", "--prune")

    $TargetBranch = "refs/heads/$Branch"

    $TargetRemote = @(
        & git ls-remote --heads origin $TargetBranch
    )

    if ($LASTEXITCODE -ne 0) {
        throw "Unable to inspect GitHub branches."
    }

    $AllRemoteBranches = @(
        & git ls-remote --heads origin
    )

    if ($LASTEXITCODE -ne 0) {
        throw "Unable to list GitHub branches."
    }

    if ($TargetRemote.Count -gt 0) {

        Show-Info ("Remote branch {0} exists. Synchronizing." -f $Branch)

        Invoke-Git -Arguments @(
            "checkout",
            "-B",
            $Branch,
            ("origin/{0}" -f $Branch)
        )

        Invoke-Git -Arguments @(
            "reset",
            "--hard",
            ("origin/{0}" -f $Branch)
        )

    }
    elseif ($AllRemoteBranches.Count -gt 0) {

        throw "GitHub has other branches but no main branch. Check the repository before continuing."

    }
    else {

        Show-Warning "GitHub repository has no branches. Preparing first commit."

        & git checkout --orphan $Branch

        if ($LASTEXITCODE -ne 0) {
            throw "Could not create the initial branch."
        }
    }

    Show-Success "GitHub branch prepared."

    # STEP 7 - COPY PROJECT FILES

    Show-Header "STEP 7 - COPYING TIMENDEX PROJECT"

    Write-Host ""
    Write-Host "Source      : $Source" -ForegroundColor White
    Write-Host "Destination : $RepositoryFolder" -ForegroundColor White

    Show-Warning "Files in the destination that are not in the source may be removed."

    if (-not (Confirm-Action "Continue copying project files?")) {
        Show-Warning "Copy cancelled."
        return
    }

    $ExcludedDirectories = @(
        ".git",
        "node_modules",
        "dist",
        ".next",
        ".turbo",
        "coverage",
        "target",
        ".gradle",
        ".idea",
        ".vscode"
    )

    $ExcludedFiles = @(
        ".env",
        ".env.local",
        ".env.development",
        ".env.production",
        ".env.test",
        "*.pem",
        "*.p12",
        "*.key",
        "id_rsa",
        "id_ed25519"
    )

    $CopyArguments = @(
        $Source,
        $RepositoryFolder,
        "/MIR",
        "/R:2",
        "/W:2",
        "/FFT",
        "/XJ",
        "/XD"
    ) + $ExcludedDirectories + @(
        "/XF"
    ) + $ExcludedFiles

    & robocopy @CopyArguments

    $CopyResult = $LASTEXITCODE

    if ($CopyResult -ge 8) {
        throw ("Robocopy failed with exit code {0}." -f $CopyResult)
    }

    Show-Success "TimendeX project copied."

    # STEP 8 - SECURITY CHECK

    Show-Header "STEP 8 - SECURITY CHECK"

    $PotentialSecrets = @(
        Get-ChildItem -LiteralPath $RepositoryFolder `
            -Recurse -File -Force -ErrorAction SilentlyContinue |
        Where-Object {
            $_.FullName -notmatch '[\\/]\.git[\\/]' -and
            $_.Name -match '^(?i)(\.env(\..*)?|id_rsa|id_ed25519|.*\.pem|.*\.p12|.*\.key)$'
        }
    )

    if ($PotentialSecrets.Count -gt 0) {

        Show-Warning "Potential secret files detected."

        $PotentialSecrets | ForEach-Object {
            Write-Host $_.FullName -ForegroundColor Yellow
        }

        if (-not (Confirm-Action "Continue despite these files?")) {
            throw "Publishing stopped because potential secrets were found."
        }
    }
    else {
        Show-Success "No obvious secret files detected."
    }

    $LargeFiles = @(
        Get-ChildItem -LiteralPath $RepositoryFolder `
            -Recurse -File -Force -ErrorAction SilentlyContinue |
        Where-Object {
            $_.FullName -notmatch '[\\/]\.git[\\/]' -and
            $_.Length -gt 100MB
        }
    )

    if ($LargeFiles.Count -gt 0) {

        Show-Warning "Files larger than 100 MB detected."

        $LargeFiles | ForEach-Object {
            Write-Host $_.FullName -ForegroundColor Yellow
        }

        if (-not (Confirm-Action "Continue with large files?")) {
            throw "Publishing stopped because large files were found."
        }
    }

    # STEP 9 - BUILD

    Show-Header "STEP 9 - BUILDING TIMENDEX"

    if ($SkipBuild) {

        Show-Warning "Build skipped."

    }
    else {

        $PackagePath = Join-Path $RepositoryFolder "package.json"

        $BuildScript = Get-BuildCommand -PackagePath $PackagePath

        if ([string]::IsNullOrWhiteSpace($BuildScript)) {

            Show-Warning "No npm build script found. Skipping build."

        }
        else {

            if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
                throw "npm is required to build this project."
            }

            if (Test-Path -LiteralPath (Join-Path $RepositoryFolder "package-lock.json")) {
                Invoke-Npm -Arguments @("ci")
            }
            else {
                Invoke-Npm -Arguments @("install")
            }

            Invoke-Npm -Arguments @("run", "build")

            Show-Success "Build completed."

        }
    }

    # STEP 10 - STAGE FILES

    Show-Header "STEP 10 - STAGING FILES"

    Invoke-Git -Arguments @("add", "-A")
    Invoke-Git -Arguments @("diff", "--cached", "--check")

    $ChangedFiles = @(& git diff --cached --name-only)

    if ($LASTEXITCODE -ne 0) {
        throw "Could not inspect staged files."
    }

    if ($ChangedFiles.Count -eq 0) {

        Show-Warning "No changes to publish."
        Show-Success "GitHub already matches this version."

        $PublishSucceeded = $true
        return
    }

    Write-Host ""
    Write-Host ("Files ready: {0}" -f $ChangedFiles.Count) -ForegroundColor Green

    Write-Host ""
    Write-Host "Changed files:" -ForegroundColor Cyan

    $ChangedFiles |
        Select-Object -First 100 |
        ForEach-Object {
            Write-Host ("  {0}" -f $_)
        }

    if ($ChangedFiles.Count -gt 100) {
        Write-Host "... additional files not displayed." -ForegroundColor Gray
    }

    Write-Host ""
    Write-Host "Change summary:" -ForegroundColor Cyan

    Invoke-Git -Arguments @("diff", "--cached", "--stat")

    if (-not (Confirm-Action "Are these the correct files?")) {

        Invoke-Git -Arguments @("reset", "--mixed", "HEAD")

        Show-Warning "Changes unstaged. Nothing was published."
        return
    }

    # STEP 11 - COMMIT

    Show-Header "STEP 11 - CREATING COMMIT"

    $DefaultCommit = "TimendeX $Version"
    $CommitTitle = $DefaultCommit

    if (-not $YesToAll) {

        $EnteredTitle = Read-Host ("Commit title (Enter for {0})" -f $DefaultCommit)

        if (-not [string]::IsNullOrWhiteSpace($EnteredTitle)) {
            $CommitTitle = $EnteredTitle.Trim()
        }
    }

    if ($CommitTitle.Length -gt 200) {
        throw "Commit title exceeds 200 characters."
    }

    Invoke-Git -Arguments @(
        "commit",
        "-m",
        $CommitTitle
    )

    Show-Success "Commit created."

    # STEP 12 - VERIFY REMOTE HISTORY

    Show-Header "STEP 12 - VERIFYING REMOTE HISTORY"

    Invoke-Git -Arguments @("fetch", "origin", $Branch)

    $LocalCommit = ([string](& git rev-parse HEAD)).Trim()

    if ($LASTEXITCODE -ne 0) {
        throw "Could not read local commit."
    }

    $RemoteAfterCommit = @(
        & git ls-remote --heads origin $TargetBranch
    )

    if ($LASTEXITCODE -ne 0) {
        throw "Could not verify the remote branch."
    }

    if ($RemoteAfterCommit.Count -gt 0) {

        $RemoteCommit = ([string](& git rev-parse ("origin/{0}" -f $Branch))).Trim()

        if ($LASTEXITCODE -ne 0) {
            throw "Could not read remote commit."
        }

        & git merge-base --is-ancestor $RemoteCommit $LocalCommit

        if ($LASTEXITCODE -ne 0) {
            throw "Remote history diverged. No force push was attempted."
        }
    }
    else {

        Show-Info "This is the first commit for the GitHub branch."

    }

    Show-Success "History check passed."

    # STEP 13 - PUSH

    Show-Header "STEP 13 - PUSHING TO GITHUB"

    Invoke-Git -Arguments @(
        "push",
        "-u",
        "origin",
        $Branch
    )

    Show-Success "GitHub push completed."

    # STEP 14 - VERIFY

    Show-Header "STEP 14 - VERIFYING PUBLICATION"

    Invoke-Git -Arguments @("fetch", "origin", $Branch)

    $VerifiedCommit = ([string](& git rev-parse ("origin/{0}" -f $Branch))).Trim()

    if ($LASTEXITCODE -ne 0) {
        throw "Could not verify published commit."
    }

    if ($VerifiedCommit -ne $LocalCommit) {
        throw "Published commit does not match local commit."
    }

    Show-Success "GitHub branch verified."

    # FINAL RESULT

    Show-Header "TIMENDEX PUBLISH SUCCESSFUL"

    Write-Host ""
    Write-Host "Version      : $Version" -ForegroundColor Green
    Write-Host "Commit title : $CommitTitle" -ForegroundColor Green
    Write-Host "Commit ID    : $VerifiedCommit" -ForegroundColor Green
    Write-Host ""
    Write-Host "Repository:" -ForegroundColor Cyan
    Write-Host "https://github.com/foc-it/TimendeX"
    Write-Host ""
    Write-Host "GitHub Pages:" -ForegroundColor Cyan
    Write-Host $PagesUrl
    Write-Host ""

    & git log -1 --oneline

    $PublishSucceeded = $true

}
catch {

    Show-Error $_.Exception.Message

    Write-Host ""
    Show-Warning "Publishing stopped. Review the error before retrying."

}
finally {

    try {
        Set-Location -LiteralPath $OriginalLocation
    }
    catch {
        Set-Location $HOME
    }

    $Duration = (Get-Date) - $StartTime

    Write-Host ""

    if ($PublishSucceeded) {
        Write-Host "PUBLISH COMPLETED." -ForegroundColor Green
    }
    else {
        Write-Host "PUBLISH NOT COMPLETED." -ForegroundColor Yellow
    }

    Write-Host ("Elapsed time: {0}" -f $Duration.ToString("hh\:mm\:ss"))

    if ($Host.Name -eq "ConsoleHost") {
        Read-Host "Press Enter to close"
    }
}
