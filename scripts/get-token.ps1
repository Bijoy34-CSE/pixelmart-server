# dev helper: log in through the client's Better Auth and return an Authorization header for the API
function Get-Token($email, $password) {
  $session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $body = @{ email = $email; password = $password } | ConvertTo-Json
  Invoke-RestMethod -Method Post "http://localhost:3000/api/auth/sign-in/email" -Body $body -ContentType "application/json" -WebSession $session -Headers @{ Origin = "http://localhost:3000" } | Out-Null
  $token = (Invoke-RestMethod "http://localhost:3000/api/auth/token" -WebSession $session).token
  @{ Authorization = "Bearer $token" }
}