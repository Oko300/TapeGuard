# Windows setup for TapeGuard

## Foundry (required for contracts)

PowerShell cannot run the official foundry install script (`bash` / `curl -L`). Use one of these:

### Option A — Scoop (recommended)

1. Install Scoop if needed (PowerShell):

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

```powershell
iwr -useb get.scoop.sh | iex
```

2. Install Foundry:

```powershell
scoop install foundry
```

3. Check:

```powershell
forge --version
```

### Option B — Git Bash

1. Install Git for Windows (includes Git Bash).
2. Open **Git Bash** (not PowerShell).
3. Run:

```bash
curl -L https://foundry.paradigm.xyz | bash
```

4. Then:

```bash
foundryup
```

5. Close Git Bash, open a **new** PowerShell, and check:

```powershell
forge --version
```

If `forge` is still not found, add this to your user PATH:
`%USERPROFILE%\.foundry\bin`

### Option C — Prebuilt zip

1. Open: https://github.com/foundry-rs/foundry/releases
2. Download the Windows amd64 archive.
3. Extract `forge.exe`, `cast.exe`, `anvil.exe` to a folder (e.g. `C:\foundry\bin`).
4. Add that folder to your user PATH.
5. Open a new terminal and run `forge --version`.

## After forge works

From the TapeGuard root:

```powershell
cd contracts
```

```powershell
forge install foundry-rs/forge-std --no-commit
```

```powershell
forge test -vv
```

## Note on SiteRegistry address

X Layer (chain 196) SiteRegistry is:

`0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6`

Do **not** use the BSC address `0xd006ffdd…` on X Layer.
