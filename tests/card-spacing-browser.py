#!/usr/bin/env python3
"""Optional Chromium/Playwright regression for PowerWalker external tile gaps.

Renders the real dist module with synthetic Home Assistant states across six
themes, four widths and conditional states, then measures actual DOM edges.
Requires Playwright with Chromium installed; it is not a runtime dependency.
"""
from __future__ import annotations

import sys
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("SKIP: Playwright is not installed; install playwright and Chromium to run browser spacing checks.", file=sys.stderr)
    raise SystemExit(2)

ROOT = Path(__file__).resolve().parents[1]
CARD = ROOT / "dist" / "powerwalker-ups-card.js"

THEMES = {
    "halcyon-modern-dark": {"colorScheme": "dark", "--ha-card-background": "#1a1f29", "--primary-text-color": "#eef1f7", "--secondary-text-color": "#8a93a5", "--primary-background-color": "#0b0e13"},
    "halcyon-modern-light": {"colorScheme": "light", "--ha-card-background": "#ffffff", "--primary-text-color": "#1a1a1a", "--secondary-text-color": "#555555", "--primary-background-color": "#fafafa"},
    "halcyon-minimal-light": {"colorScheme": "light", "--halcyon-gap": "1.4", "--halcyon-pad": "1.3", "--halcyon-round": "0.6", "--ha-card-background": "#ffffff", "--primary-text-color": "#1a1a1a", "--secondary-text-color": "#555555", "--primary-background-color": "#fafafa"},
    "halcyon-tactile-dark": {"colorScheme": "dark", "--halcyon-gap": "1.15", "--halcyon-pad": "1.12", "--halcyon-round": "1.1", "--ha-card-background": "#1a1f29", "--primary-text-color": "#eef1f7", "--secondary-text-color": "#8a93a5", "--primary-background-color": "#0b0e13"},
    "ha-default-light": {"colorScheme": "light", "--ha-card-background": "#ffffff", "--primary-text-color": "#1a1a1a", "--secondary-text-color": "#555555", "--primary-background-color": "#fafafa"},
    "ha-default-dark": {"colorScheme": "dark", "--ha-card-background": "#242424", "--primary-text-color": "#f2f2f2", "--secondary-text-color": "#b8b8b8", "--primary-background-color": "#111111"},
}
EXPECTED = {"halcyon-modern-dark": 12.0, "halcyon-modern-light": 12.0, "halcyon-minimal-light": 16.797, "halcyon-tactile-dark": 13.797, "ha-default-light": 12.0, "ha-default-dark": 12.0}

def synthetic_states() -> dict:
    values = {
        "manufacturer": ("DEMO", ""), "model": ("Demo UPS", ""), "firmware": ("1.0", ""), "serial_number": ("DEMO-0001", ""),
        "mode": ("line", ""), "topology": ("online", ""), "battery_level": ("87", "%"), "battery_status": ("normal", ""),
        "battery_test_result": ("no_failure", ""), "battery_runtime": ("3725", "s"),
        "battery_voltage_positive": ("39.7", "V"), "battery_voltage_negative": ("unavailable", "V"),
        "temperature": ("26.8", "°C"), "input_frequency": ("50.0", "Hz"), "bypass_frequency": ("50.0", "Hz"),
        "bypass_voltage": ("240.0", "V"), "input_phases": ("1", ""), "output_phases": ("1", ""), "battery_cells": ("3", ""),
        "rated_apparent_power": ("1500", "VA"), "rated_active_power": ("1500", "W"), "output_load_r": ("87", "%"),
        "input_voltage_r": ("239.6", "V"), "output_voltage_r": ("230.6", "V"), "output_current_r": ("1.4", "A"),
        "output_real_power_r": ("100", "W"), "output_apparent_power_r": ("300", "VA"),
    }
    states = {}
    for role, (state, unit) in values.items():
        attrs = {"unit_of_measurement": unit} if unit else {}
        states[f"sensor.powerwalker_ups_{role}"] = {"state": state, "attributes": attrs}
    warnings = ["power_failure", "low_battery", "ups_failed", "on_battery", "battery_test_in_progress", "bypass_active", "communication_lost", "going_shutdown", "overtemperature", "overload", "epo_active", "main_neutral_loss", "main_phase_error", "site_fault", "bypass_abnormal", "bypass_phase_error", "battery_open", "battery_overcharge", "overload_warning", "fan_lock", "maintain_cover_open", "charger_fault"]
    for role in warnings:
        states[f"binary_sensor.powerwalker_ups_warning_{role}"] = {"state": "off", "attributes": {}}
    return states

MEASURE_JS = r'''async ({profile, states, config, width}) => {
  const card = document.getElementById("card"); const root = document.documentElement;
  for (const prop of Array.from(root.style)) if (prop.startsWith("--")) root.style.removeProperty(prop);
  if (profile.colorScheme) root.style.colorScheme = profile.colorScheme;
  for (const [key, value] of Object.entries(profile)) { if (key === "colorScheme") continue; root.style.setProperty(key.startsWith("--") ? key : `--${key}`, String(value)); }
  document.getElementById("stage").style.width = `${width}px`;
  card.setConfig(config);
  card.hass = { states, language: "pl", locale: { language: "pl-PL", time_format: "24" }, entities: {}, devices: {}, callWS: () => Promise.resolve({}) };
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const rootEl = card.shadowRoot; const visible = (el) => !!el && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0;
  const gapsOf = (elements) => {
    const raw = [];
    for (const el of elements) {
      const rect = el.getBoundingClientRect(); if (rect.width <= 0 || rect.height <= 0) continue;
      let row = raw.find((candidate) => Math.abs(candidate.top - rect.top) <= 2);
      if (!row) { row = { top: rect.top, bottom: rect.bottom, items: [] }; raw.push(row); }
      row.items.push(rect); row.top = Math.min(row.top, rect.top); row.bottom = Math.max(row.bottom, rect.bottom);
    }
    raw.sort((a, b) => a.top - b.top);
    const horizontal = [], vertical = [];
    for (const row of raw) {
      const items = row.items.slice().sort((a, b) => a.left - b.left);
      for (let i = 1; i < items.length; i += 1) horizontal.push(Number((items[i].left - items[i - 1].right).toFixed(3)));
    }
    for (let i = 1; i < raw.length; i += 1) vertical.push(Number((raw[i].top - raw[i - 1].bottom).toFixed(3)));
    return { horizontal, vertical };
  };
  const grids = [...rootEl.querySelectorAll(".pw-tile-grid")].filter(visible).map((grid) => {
    const style = getComputedStyle(grid); const gaps = gapsOf([...grid.children].filter(visible));
    return { name: grid.className, gap: style.gap, horizontal: gaps.horizontal, vertical: gaps.vertical };
  });
  const content = rootEl.querySelector(".pw-content"); const contentGaps = gapsOf([...content.children].filter(visible));
  const sections = [...rootEl.querySelectorAll(".pw-section")].filter(visible).map((section) => getComputedStyle(section).gap);
  const tiles = [...rootEl.querySelectorAll(".pw-load-tile,.pw-battery-tile,.pw-runtime-tile,.pw-metric-tile")].filter(visible);
  const cardBox = rootEl.querySelector("ha-card.pw-card");
  return {
    grids, contentHorizontal: contentGaps.horizontal, contentVertical: contentGaps.vertical, sectionGaps: sections,
    contentGap: getComputedStyle(content).gap,
    noTileMargins: tiles.every((tile) => getComputedStyle(tile).margin.split(" ").every((part) => parseFloat(part) === 0)),
    overflow: cardBox.scrollWidth > cardBox.clientWidth + 1 || rootEl.querySelector(".pw-root").scrollWidth > rootEl.querySelector(".pw-root").clientWidth + 1,
  };
}'''

def main() -> int:
    passed = 0
    failures: list[str] = []
    def check(condition: bool, message: str) -> None:
        nonlocal passed
        if condition: passed += 1
        else: failures.append(message)
    states = synthetic_states()
    html = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}</style></head><body><div id="stage"><powerwalker-ups-card id="card"></powerwalker-ups-card></div></body></html>'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            page = browser.new_page(viewport={"width": 1600, "height": 1400})
            page_errors: list[str] = []
            console_errors: list[str] = []
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
            page.set_content(html, wait_until="load")
            page.add_script_tag(path=str(CARD))
            for theme, expected in EXPECTED.items():
                for width in (360, 390, 640, 1440):
                    for state_name in ("standard", "warnings", "hidden", "offline"):
                        if state_name != "standard" and width not in (360, 1440): continue
                        current = dict(states); config = {"type": "custom:powerwalker-ups-card", "name": "PowerWalker UPS"}
                        if state_name == "warnings":
                            current["binary_sensor.powerwalker_ups_warning_low_battery"] = {"state": "on", "attributes": {}}
                            current["binary_sensor.powerwalker_ups_warning_on_battery"] = {"state": "on", "attributes": {}}
                        elif state_name == "hidden":
                            config["sections"] = {"diagnostics": False, "battery": False}
                            config["tiles"] = {"temperature": False, "input_frequency": False}
                        elif state_name == "offline":
                            current = {key: ({**value, "state": "unavailable"} if key.startswith(("sensor.powerwalker_ups_", "binary_sensor.powerwalker_ups_")) else value) for key, value in current.items()}
                        result = page.evaluate(MEASURE_JS, {"profile": THEMES[theme], "states": current, "config": config, "width": width})
                        label = f"{theme} {width}px {state_name}"
                        check(bool(result["grids"]), f"{label}: tile grids render")
                        check(result["noTileMargins"], f"{label}: tiles have zero outer margins")
                        check(not result["overflow"], f"{label}: no horizontal overflow")
                        for grid in result["grids"]:
                            for value in grid["horizontal"] + grid["vertical"]:
                                check(abs(value - expected) <= 0.2, f"{label} {grid['name']}: actual edge gap {value} != {expected}")
                        for value in result["contentHorizontal"] + result["contentVertical"]:
                            check(abs(value - expected) <= 0.2, f"{label}: content group gap {value} != {expected}")
                        for computed in result["sectionGaps"] + [result["contentGap"]]:
                            check(abs(float(str(computed).replace("px", "")) - expected) <= 0.2, f"{label}: computed section/content gap {computed} != {expected}")
                        for horizontal in [value for grid in result["grids"] for value in grid["horizontal"]]:
                            for vertical in [value for grid in result["grids"] for value in grid["vertical"]]:
                                check(abs(horizontal - vertical) <= 0.5, f"{label}: X/Y differ by more than 0.5px ({horizontal}/{vertical})")
            check(not page_errors, f"page errors: {page_errors}")
            check(not console_errors, f"console errors: {console_errors}")
        finally:
            browser.close()
    if failures:
        print(f"FAIL PowerWalker UPS Card browser spacing: {passed} passed, {len(failures)} failed")
        for failure in failures[:20]: print(" -", failure)
        return 1
    print(f"OK PowerWalker UPS Card browser spacing: {passed} assertions passed, 0 failed")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
