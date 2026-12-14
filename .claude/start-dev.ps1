# Makes sure the dashboard (npm run dev) runs when Claude Code opens this project.
# Inside VS Code the folder's task (.vscode/tasks.json) starts it in VS Code's own terminal, so this
# never opens an extra window there. Outside VS Code it falls back to a minimized cmd window.
$url = 'http://localhost:5173'
$running = { [bool](Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue) }
$inVsCode = $env:TERM_PROGRAM -eq 'vscode' -or $env:VSCODE_PID -or $env:VSCODE_IPC_HOOK_CLI

if (& $running) {
  $msg = "Dashboard already running at $url"
} elseif ($inVsCode) {
  # Give VS Code's task a moment to start it.
  for ($i = 0; $i -lt 10 -and -not (& $running); $i++) { Start-Sleep -Milliseconds 500 }
  if (& $running) {
    $msg = "Dashboard running at $url (VS Code terminal)"
  } else {
    # The folder-open task only fires when VS Code opens the folder, not on a new Claude session: start it hidden.
    Start-Process cmd.exe -ArgumentList '/c', 'npm run dev' -WorkingDirectory (Split-Path $PSScriptRoot) -WindowStyle Hidden
    $msg = "Started the dashboard at $url (hidden in the background)"
  }
} else {
  Start-Process cmd.exe -ArgumentList '/k', 'npm run dev' -WorkingDirectory (Split-Path $PSScriptRoot) -WindowStyle Minimized
  $msg = "Started the dashboard at $url (minimized window; close it to stop)"
}
@{ systemMessage = $msg } | ConvertTo-Json -Compress
