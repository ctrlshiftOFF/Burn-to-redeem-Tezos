# Burn-to-Redeem Factory - Test Runner (Windows via WSL)
#
# SmartPy requires Linux. This script executes tests/compile commands in WSL.
#
# Usage:
#   .\contracts\run_tests.ps1
#   .\contracts\run_tests.ps1 all
#   .\contracts\run_tests.ps1 factory
#   .\contracts\run_tests.ps1 compat
#   .\contracts\run_tests.ps1 fa2
#   .\contracts\run_tests.ps1 compile
#   .\contracts\run_tests.ps1 compile_fa2

param(
    [ValidateSet("all", "factory", "compat", "fa2", "compile", "compile_fa2")]
    [string]$Target = "all",
    [string]$WslDistro = "Ubuntu-24.04"
)

$ProjectDirLinux = "/mnt/c/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts"

function Invoke-WslSmartPy {
    param([string]$BashCommand)

    $fullCommand = "set -e; source ~/smartpy-env/bin/activate; cd $ProjectDirLinux; $BashCommand"
    wsl -d $WslDistro -- bash -lc $fullCommand
    return $LASTEXITCODE
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Burn-to-Redeem Factory SmartPy Runner" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$exitCode = 1

switch ($Target) {
    "factory" {
        Write-Host "Running factory tests..." -ForegroundColor Yellow
        $exitCode = Invoke-WslSmartPy "SMARTPY_OUTPUT_DIR=./test_output python3 tests/test_factory.py"
    }
    "compat" {
        Write-Host "Running FA2 transfer compatibility tests..." -ForegroundColor Yellow
        $exitCode = Invoke-WslSmartPy "SMARTPY_OUTPUT_DIR=./test_output python3 tests/test_fa2_transfer_compat.py"
    }
    "fa2" {
        Write-Host "Running FA2 test token script..." -ForegroundColor Yellow
        $exitCode = Invoke-WslSmartPy "SMARTPY_OUTPUT_DIR=./test_output python3 src/fa2_test_token.py"
    }
    "compile" {
        Write-Host "Compiling factory..." -ForegroundColor Yellow
        $exitCode = Invoke-WslSmartPy "SMARTPY_OUTPUT_DIR=./output python3 deploy/deploy_factory.py && echo '' && echo 'Output files:' && ls output/factory_deploy/"
    }
    "compile_fa2" {
        Write-Host "Compiling FA2 test token..." -ForegroundColor Yellow
        $exitCode = Invoke-WslSmartPy "SMARTPY_OUTPUT_DIR=./output python3 deploy/deploy_fa2.py && echo '' && echo 'Output files:' && ls output/fa2_deploy/"
    }
    default {
        Write-Host "Running full contract test suite..." -ForegroundColor Yellow
        $exitCode = Invoke-WslSmartPy "SMARTPY_OUTPUT_DIR=./test_output python3 tests/test_factory.py && SMARTPY_OUTPUT_DIR=./test_output python3 tests/test_fa2_transfer_compat.py"
    }
}

Write-Host ""
if ($exitCode -eq 0) {
    Write-Host "Success: command completed." -ForegroundColor Green
} else {
    Write-Host "Failed: command exited with code $exitCode." -ForegroundColor Red
}

exit $exitCode
