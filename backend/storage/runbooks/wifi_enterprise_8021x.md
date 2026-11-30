# IT Runbook: Enterprise 802.1X Wi-Fi Configuration

**Document ID:** RUN-NET-003  
**Category:** Wireless Networking  
**Target Audience:** Tier-1 IT Support & Field Technicians  
**Last Updated:** 2026-08-20  

---

## 1. Network Profile: "Corp-Secure-WiFi"
* **SSID:** `Corp-Secure-WiFi`
* **Security Protocol:** WPA3-Enterprise / WPA2-Enterprise
* **Authentication Method:** EAP-TLS (Certificate-Based) or PEAP-MSCHAPv2 (Username & Password)

---

## 2. Common Issues and Fixes
### Issue A: "Can't connect to this network" (Windows 11)
* **Root Cause:** Corrupted cached Wi-Fi profile in the WLAN service.
* **Resolution Steps:**
  1. Open PowerShell as Admin and forget the existing profile:
     `netsh wlan delete profile name="Corp-Secure-WiFi"`
  2. Restart WLAN AutoConfig service:
     `net stop wlansvc && net start wlansvc`
  3. Reconnect and accept the internal Enterprise Root CA certificate when prompted.

### Issue B: Roaming Disconnects in Conference Rooms
* **Root Cause:** Aggressive Wi-Fi Roaming setting on Intel Wi-Fi 6 AX200/AX201 chipsets.
* **Resolution Steps:**
  1. Open Device Manager -> Network Adapters -> Intel Wi-Fi -> Properties -> Advanced.
  2. Set **Roaming Aggressiveness** to **3. Medium** (default 5. Highest causes premature AP hopping).
  3. Set **Preferred Band** to **5GHz Band**.
