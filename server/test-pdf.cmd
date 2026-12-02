@echo off
if not defined ACCESS_TOKEN (
  echo Set ACCESS_TOKEN to a short-lived access token before running this check.
  exit /b 1
)
if not defined PORT set "PORT=5000"
if not defined API_PREFIX set "API_PREFIX=/api"
curl.exe -sS -X GET "http://127.0.0.1:%PORT%%API_PREFIX%/payroll/6ab6536fdef1ed3349d70a8e/payslip/pdf?download=1" -H "Authorization: Bearer %ACCESS_TOKEN%" -o test_payslip.pdf