# Burn-to-Redeem Factory — Test Runner (Windows via WSL)
#
# SmartPy requires Linux. This script runs the tests via WSL (Ubuntu-24.04).
#
# Prerequisites:
#   1. WSL with Ubuntu-24.04: wsl --install Ubuntu-24.04
#   2. SmartPy installed in WSL:
#      wsl -d Ubuntu-24.04 -- bash -c "python3 -m venv ~/smartpy-env && source ~/smartpy-env/bin/activate && pip install smartpy-tezos"
#
# Usage:
#   .\contracts\run_tests.ps1           # Run all factory tests
#   .\contracts\run_tests.ps1 fa2       # Run FA2 token tests only
#   .\contracts\run_tests.ps1 compile   # Compile contract for deployment

param(
    [string]$Target = "all"
)

$WSL_DISTRO = "Ubuntu-24.04"
$PROJECT_DIR = "/mnt/c/Users/OFF/Documents/GitHub/Burn-to-redeem-Tezos/contracts"

function Run-SmartPy {
    param([string]$Command)
    wsl -d $WSL_DISTRO -- bash -c "source ~/smartpy-env/bin/activate && cd $PROJECT_DIR && $Command"
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Burn-to-Redeem Factory — SmartPy Tests" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

switch ($Target) {
    "fa2" {
        Write-Host "Running FA2 test token tests..." -ForegroundColor Yellow
        Run-SmartPy "SMARTPY_OUTPUT_DIR=./test_output python src/fa2_test_token.py"
    }
    "compile" {
        Write-Host "Compiling factory for deployment..." -ForegroundColor Yellow
        Run-SmartPy "SMARTPY_OUTPUT_DIR=./output python deploy/deploy_factory.py && echo '' && echo 'Output files:' && ls output/factory_deploy/"
    }
    "compile_fa2" {
        Write-Host "Compiling FA2 test token for deployment..." -ForegroundColor Yellow
        Run-SmartPy "SMARTPY_OUTPUT_DIR=./output python deploy/deploy_fa2.py && echo '' && ls output/fa2_deploy/"
    }
    default {
        Write-Host "Running full factory test suite..." -ForegroundColor Yellow
        Run-SmartPy "SMARTPY_OUTPUT_DIR=./test_output python tests/test_factory.py"
    }
}

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "All tests passed!" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "Tests FAILED (exit code: $LASTEXITCODE)" -ForegroundColor Red
}
