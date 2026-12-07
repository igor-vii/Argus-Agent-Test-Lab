# Ways to work with Argus

There are three practical ways to use Argus. Choose based on how much independence, control, and repeatability the team needs.

## Option A — Independent, scoped engagement

**Best for:** first-time assessments, pre-launch reviews, partner integrations, vendor verification, and investor/technical due diligence.

### Typical process

1. **Scope and authorization** — identify the system owner, target endpoints, environment, participant role, permitted operations, data boundaries, and test budget.
2. **Readiness check** — confirm that the target can complete the agreed normal-path interaction. A confirmed baseline FAIL stops the relevant battery before adversarial probes; HOLD, OBSERVED, or diagnostic classifications are handled according to the runner's declared policy and remain visible rather than being relabelled as PASS.
3. **Pre-registration** — freeze the applicable scenarios, expected invariants, and observation boundaries before the run.
4. **Controlled execution** — run the agreed failure scenarios against the external SUT.
5. **Evidence review** — correlate permitted protocol exchanges, state observations, logs, and timestamps.
6. **Report and follow-up** — deliver findings, limitations, unresolved questions, and a re-test plan if the owner ships a fix.

### Deliverables may include

- scope and test-environment statement;
- target identity and tested build/version;
- scenario matrix and expected invariants;
- run summary and evidence-backed findings;
- unresolved/unknown outcomes and their implications;
- fix verification or re-run results, if separately included.

A managed engagement is scoped before work begins. Remediation, implementation, and ongoing monitoring are not implied.

## Option B — Self-service in the Argus Console

**Best for:** engineering teams that want to register their own SUT and initiate supported batteries themselves.

Start at [console.argus-lab.tech](https://console.argus-lab.tech).

### Typical workflow

1. Create an account.
2. Register the endpoint/system you own or are authorized to test.
3. Complete endpoint ownership verification as prompted by the console.
4. Select an available battery and run mode.
5. Inspect the run history and report; download the report where available.

### Understand the two run modes

- **MOCK simulation:** rehearses the console workflow using a deterministic simulated target. It does not test your live endpoint and must not be presented as evidence that your product passed.
- **ENGINE run:** invokes the real Argus engine against the registered target, subject to the selected battery's support and readiness requirements.

The Console may expose MCP connectivity so a supported coding agent can inspect available Argus tools and interact with the service. Connector setup and current access requirements are shown in the Console's Agents area.

Current availability, battery support, run limits, and pricing are shown in the Console. Console reports are customer run artifacts; they are not automatically appended to the public signed registry.

## Option C — GitHub Actions / CI integration

**Best for:** teams that want repeatable checks during pull requests, releases, or scheduled drift detection.

Use the [Argus GitHub Action](https://github.com/igor-vii/argus-action).

### How it works

1. Add an `argus.sut.json` file to the SUT repository. It tells the Action how to start the SUT in the runner and how to check readiness.
2. Create an Argus API key in the Console and save it as the GitHub Actions secret `ARGUS_API_KEY`.
3. Add the Action to a workflow and pin a version appropriate for your release policy.
4. The Action obtains a signed engine bundle and verifies its signature and content hash before execution.
5. It starts the configured SUT in the runner, executes the selected battery, and publishes the check result and evidence artifacts.
6. Review the run URL, check annotations, and downloadable evidence.

The Action's current README is the source of truth for supported batteries, configuration fields, verdict mapping, billing, and version inputs.

### Illustrative SUT contract

The following is a shape example. Replace the start command, port, and readiness URL with those of your own test application.

```json
{
  "schema": "argus.sut.v0",
  "start": "npm run start:sut",
  "ready": {
    "url": "http://127.0.0.1:5071/health",
    "timeout_ms": 30000
  },
  "env": {
    "PORT": "5071"
  },
  "battery": "x402-core"
}
```

The SUT must be safe to run in the CI environment. Do not put production private keys, live customer data, or unrestricted payment credentials into a test runner.

### Illustrative workflow

The following example runs the Action on pull requests and manual dispatch. The exact action inputs and supported contract fields are maintained in the [Action README](https://github.com/igor-vii/argus-action#readme).

```yaml
name: Argus battery

on:
  pull_request:
    branches: [main]
  workflow_dispatch: {}

jobs:
  argus:
    runs-on: ubuntu-latest
    permissions:
      checks: write
      contents: read
    steps:
      - uses: actions/checkout@v4
      - uses: igor-vii/argus-action@v2
        with:
          console-url: https://console.argus-lab.tech
          console-api-key: ${{ secrets.ARGUS_API_KEY }}
          public-run: true
          comment: false
```

Pin a specific Action release (for example, a tested `v2.x.y` tag) when your release policy requires reproducible CI dependencies. Check the Action README for the current release tag and all available inputs.

## The public GitHub repository: verify evidence, not your application

The public [Argus-Agent-Test-Lab repository](https://github.com/igor-vii/Argus-Agent-Test-Lab) contains selected signed records and a verifier.

You can clone it and run:

```bash
node tools/registry/verify-registry.mjs
```

That verifies the integrity of Argus's published registry and pinned evidence. It does **not** run the Argus engine against your own application. To test your SUT yourself, use Option B (Console) or Option C (GitHub Action).

## Which option should I choose?

| Need | Recommended path |
|---|---|
| Independent outside review before a launch or funding round | Scoped engagement |
| Run a supported test on my own registered endpoint | Console |
| Repeat tests automatically on code changes | GitHub Action |
| Verify that Argus's public evidence registry has not been altered | Public repository verifier |
| Need a custom scenario or a target not supported by self-service | Discuss a scoped engagement |

All testing requires an authorized target and an agreed scope. The available test depth depends on the observable interface, environment, and scenario support.
