# IT Runbook: Active Directory Account Lockout & MFA Reset Policy

**Document ID:** RUN-SEC-002  
**Category:** Identity & Access Management (IAM)  
**Target Audience:** Tier-1 IT Support Engineers  
**Last Updated:** 2026-10-01  

---

## 1. Account Lockout Rules
* **Lockout Threshold:** 5 consecutive invalid password attempts within 15 minutes.
* **Lockout Duration:** 30 minutes automatic lockout, or immediate manual reset by IT Support.
* **Verification Protocol Before Unlocking:**
  1. Confirm employee full name, official employee ID (EMP-XXXX), and manager's name.
  2. Verify that the lockout was not triggered by a brute-force pattern across multiple geographical IP addresses (check Okta System Log).

---

## 2. Multi-Factor Authentication (MFA) Desynchronization
* **Symptom:** User types the 6-digit TOTP code from Microsoft Authenticator or Google Authenticator, but system returns "Invalid Code".
* **Root Cause:** Device clock time drift on the employee's mobile phone (even a 30-second clock skew invalidates TOTP tokens).
* **Resolution Steps:**
  1. Have the user open their phone **Settings -> General -> Date & Time**.
  2. Toggle **Set Automatically** off and back on to force NTP time synchronization.
  3. In Google Authenticator: Go to `Settings -> Time correction for codes -> Sync now`.
  4. If user lost their phone: Generate a temporary one-time bypass code valid for 4 hours.

---

## 3. Password Expiration Policy
* Passwords expire every **90 days**.
* Minimum length: 14 characters, including uppercase, lowercase, numbers, and special symbols.
* Passwords cannot match the user's previous 5 passwords.
