# Security Policy

## Supported versions

Security fixes are applied to the latest version on the default branch. Older commits and preview branches may not receive security updates.

## Reporting a vulnerability

Please do not disclose suspected vulnerabilities in a public issue or pull request.

Use GitHub's **Report a vulnerability** option in the repository's Security tab when private vulnerability reporting is available. Include:
- A clear description and potential impact.
- Reproduction steps or a proof of concept that does not access real customer data.
- Affected files, endpoints or versions.
- Any suggested mitigation.

If private reporting is unavailable, contact the repository maintainer privately through a verified GitHub contact method. Do not include passwords, access tokens, database URLs, OTP values or customer records in a report.

## Data and credential handling

- Never commit .env files or production credentials.
- Use a dedicated BizNexa database; do not point setup or migration commands at another project's database.
- Keep secrets in the deployment platform's secret manager.
- Use least-privilege accounts and rotate any credential that may have been exposed.
- Report suspected customer-data exposure immediately and preserve relevant audit evidence.

## Scope

This policy covers the BizNexa repository and its application code. Third-party services and hosting providers remain subject to their own security reporting processes.
