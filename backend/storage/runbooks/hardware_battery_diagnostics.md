# IT Runbook: Laptop Hardware & Battery Diagnostic SOP

**Document ID:** RUN-HW-005  
**Category:** Hardware Diagnostics & RMA  
**Target Audience:** Tier-1 Field IT Support  
**Last Updated:** 2026-09-28  

---

## 1. Battery Degradation & Swelling Triage
* **Symptoms:** Laptop chassis bulging near touchpad, battery drains in under 45 minutes, system shuts down abruptly under load.
* **SAFETY WARNING:** If physical battery swelling is reported, advise the employee to immediately unplug the laptop, power it down, and do not charge it. Swollen lithium-ion cells pose a fire risk.
* **Windows Battery Health Report Generation:**
  1. Open PowerShell as Administrator.
  2. Run: `powercfg /batteryreport /output "C:\battery_report.html"`
  3. Inspect `DESIGN CAPACITY` vs `FULL CHARGE CAPACITY`.
  4. If Full Charge Capacity is below **60%** of Design Capacity, the device qualifies for warranty battery replacement.

---

## 2. Thermal Throttling & Fan Noise
* **Symptoms:** High fan pitch, CPU clock speed drops to 0.79 GHz (thermal lock).
* **Fix Steps:**
  1. Verify BIOS firmware version via `wmic bios get smbiosbiosversion`.
  2. Clear air vents with compressed air canister.
  3. Run Dell SupportAssist or Lenovo Vantage hardware scan.
