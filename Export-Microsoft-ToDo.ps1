#requires -Version 7.0
<#
.SYNOPSIS
  Read-only Microsoft To Do export for Meine Listen (MIT).
.DESCRIPTION
  Uses the official Microsoft Graph PowerShell authentication module.
  Does not alter Microsoft tasks or upload the JSON anywhere.
#>
[CmdletBinding()]
param(
    [string]$OutputPath = 'Meine-Listen-Import.json',
    [string]$TenantId = 'common',
    [switch]$DeviceCode,
    [switch]$Force
)
$ErrorActionPreference = 'Stop'
if (-not (Get-Module -ListAvailable -Name Microsoft.Graph.Authentication | Where-Object { $_.Version -ge [version]'2.37.0' })) {
    throw 'Install-Module Microsoft.Graph.Authentication -Scope CurrentUser -MinimumVersion 2.37.0'
}
Import-Module Microsoft.Graph.Authentication -MinimumVersion 2.37.0
$destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputPath)
if ((Test-Path -LiteralPath $destination) -and -not $Force) {
    throw "Output already exists: $destination. Choose another -OutputPath or use -Force."
}
function Get-GraphPages([string]$Uri) {
    while ($Uri) {
        $u = [uri]$Uri
        if ($u.Scheme -ne 'https' -or $u.Host -ne 'graph.microsoft.com') {
            throw 'Unexpected Graph pagination URL.'
        }
        $page = Invoke-MgGraphRequest -Method GET -Uri $Uri -OutputType PSObject
        foreach ($item in $page.value) { $item }
        $Uri = $page.'@odata.nextLink'
    }
}
function Get-StableId([string]$Kind, [string]$SourceId) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($SourceId))
        return ('ms-' + $Kind + '-' + ([BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()))
    } finally { $sha.Dispose() }
}
function Limit-Text([string]$Text, [int]$Limit, [string]$Fallback) {
    if ([string]::IsNullOrWhiteSpace($Text)) { return $Fallback }
    if ($Text.Length -le $Limit) { return $Text }
    Write-Warning "A text exceeded the target application's $Limit-character limit and was shortened."
    $length = $Limit
    if ([char]::IsHighSurrogate($Text[$length - 1])) { $length-- }
    return $Text.Substring(0, $length)
}
$lists = [System.Collections.Generic.List[object]]::new()
$tasks = [System.Collections.Generic.List[object]]::new()
$seenLists = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
$seenTasks = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
$connected = $false
try {
    $auth = @{ Scopes = @('Tasks.Read'); TenantId = $TenantId; ContextScope = 'Process'; NoWelcome = $true }
    if ($DeviceCode) { $auth.UseDeviceAuthentication = $true }
    Connect-MgGraph @auth
    $connected = $true
    Write-Host ('Microsoft account: ' + (Get-MgContext).Account)
    foreach ($list in (Get-GraphPages 'https://graph.microsoft.com/v1.0/me/todo/lists')) {
        if (-not $list.id) { throw 'A Microsoft list has no ID.' }
        if (-not $seenLists.Add([string]$list.id)) { continue }
        $listId = 'inbox'
        if ($list.wellknownListName -ne 'defaultList') {
            $listId = Get-StableId 'list' ([string]$list.id)
            $lists.Add([ordered]@{
                id = $listId
                name = (Limit-Text ([string]$list.displayName) 100 'Microsoft To Do')
                color = 'blue'
                icon = 'list'
            })
        }
        Write-Host ('Reading list: ' + $list.displayName)
        $encoded = [uri]::EscapeDataString([string]$list.id)
        foreach ($task in (Get-GraphPages "https://graph.microsoft.com/v1.0/me/todo/lists/$encoded/tasks")) {
            if (-not $task.id) { throw 'A Microsoft task has no ID.' }
            $id = Get-StableId 'task' ($list.id + ':' + $task.id)
            if (-not $seenTasks.Add($id)) { continue }
            $created = [long]0
            if ($task.createdDateTime) {
                try { $created = ([DateTimeOffset]$task.createdDateTime).ToUnixTimeMilliseconds() }
                catch { Write-Warning 'An invalid creation timestamp was replaced with 0.' }
            }
            $tasks.Add([ordered]@{
                id = $id
                title = (Limit-Text ([string]$task.title) 500 '(Ohne Titel)')
                list = $listId
                done = ($task.status -eq 'completed')
                star = ($task.importance -eq 'high')
                day = $null
                created = $created
            })
        }
    }
    $export = [ordered]@{
        lists = $lists.ToArray()
        tasks = $tasks.ToArray()
        backgrounds = @{}
        theme = 'auto'
        sort = 'new'
    }
    $json = ConvertTo-Json -InputObject $export -Depth 10
    # CreateNew avoids overwriting an existing file unless explicitly requested.
    $mode = if ($Force) { [IO.FileMode]::Create } else { [IO.FileMode]::CreateNew }
    $stream = [IO.File]::Open($destination, $mode, [IO.FileAccess]::Write, [IO.FileShare]::None)
    try {
        $writer = [IO.StreamWriter]::new($stream, [Text.UTF8Encoding]::new($false))
        try { $writer.Write($json) } finally { $writer.Dispose() }
    } finally { $stream.Dispose() }
    Write-Host ("Export: {0} custom lists, {1} tasks. File: {2}" -f $lists.Count, $tasks.Count, $destination)
    Write-Host 'Import in Meine Listen using the merge option. Keep this file private.'
} finally {
    if ($connected) { Disconnect-MgGraph | Out-Null }
}
