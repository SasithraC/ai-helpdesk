# IT Runbook: Cisco AnyConnect & GlobalProtect VPN Troubleshooting

**Document ID:** RUN-NET-001  
**Category:** Network & Remote Access  
**Target Audience:** Tier-1 IT Support & Employee Self-Service  
**Last Updated:** 2026-09-15  

---

## 1. Error 412: Secure Gateway Unreachable
* **Symptoms:** User receives "The secure gateway has rejected the connection attempt (Error 412)" when attempting to connect from home.
* **Root Cause 1:** Local Wi-Fi router MTU packet size mismatch causing packet fragmentation during TLS handshake.
* **Resolution Steps:**
  1. Open Command Prompt (cmd) as Administrator on Windows.
  2. Run the command:
     `netsh interface ipv4 set subinterface "Wi-Fi" mtu=1350 store=persistent`
  3. Restart the AnyConnect client service.
* **Root Cause 2:** Expired client certificate in Windows Certificate Manager (`certmgr.msc`).
  * If the certificate has expired, issue a temporary 24-hour bypass token and trigger the Intune device sync.

---

## 2. Error 401: Authentication Failed / Invalid Credentials
* **Symptoms:** Password prompt repeatedly shakes or returns "Login Denied".
* **Root Cause:** User password was changed recently, but Windows Credential Manager has cached the old NT hash.
* **Resolution Steps:**
  1. Navigate to: `Control Panel -> Credential Manager -> Windows Credentials`.
  2. Locate any entries starting with `vpn.` or `enterprise.auth`.
  3. Click **Remove**.
  4. Disconnect and reconnect using current Active Directory credentials.

---

## 3. Split Tunneling Configuration
* Internal corporate IPs (`10.0.0.0/8` and `172.16.0.0/12`) route through the VPN tunnel.
* General public internet traffic (YouTube, Spotify, Zoom) bypasses the tunnel.
* If user complains of slow Zoom calls while on VPN, verify split-tunnel routing table via:
  `route print -4`
