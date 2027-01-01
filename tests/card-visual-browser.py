#!/usr/bin/env python3
"""Optional Chromium/Playwright regression for PowerWalker visual changes.

Covers the conditional runtime highlight, the battery health header pill,
battery tile cleanup/centring and the CSS-only 100-square wave across themes,
widths, operating modes, test results, missing data, SOC values and
prefers-reduced-motion. Requires Playwright with Chromium; it is not a runtime
or CI dependency.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("SKIP: Playwright is not installed; install playwright and Chromium to run browser visual checks.", file=sys.stderr)
    raise SystemExit(2)

ROOT = Path(__file__).resolve().parents[1]
CARD = ROOT / "dist" / "powerwalker-ups-card.js"
WIDTHS = (360, 390, 640, 1440)

THEMES = {
    "Halcyon Modern": {
        "colorScheme": "dark",
        "--ha-card-background": "#1a1f29",
        "--primary-text-color": "#e9eef4",
        "--secondary-text-color": "#7f8a97",
        "--primary-color": "#8e9dff",
        "--success-color": "#4ade9a",
        "--error-color": "#ff6b6b",
        "--halcyon-surface": "#151922",
        "--halcyon-surface-2": "#242933",
        "--halcyon-surface-3": "#222834",
        "--halcyon-text": "#eef1f7",
        "--halcyon-strong": "#ffffff",
        "--halcyon-text-2": "#c9cfdc",
        "--halcyon-muted": "#8a93a5",
        "--halcyon-line": "rgba(255, 255, 255, 0.07)",
        "--halcyon-accent": "#8e9dff",
        "--halcyon-accent-text": "#c3cbff",
        "--halcyon-ink": "#0f1222",
        "--halcyon-round": "1",
        "--state-active-color": "#8e9dff",
        "--hx-g": "linear-gradient(135deg, rgb(142, 157, 255), rgb(163, 176, 255))",
        "--halcyon-on-shadow": "0 6px 18px rgba(0, 0, 0, 0.3)",
    },
    "Halcyon Minimal Light": {
        "colorScheme": "light",
        "--ha-card-background": "#ffffff",
        "--primary-text-color": "#1a1a19",
        "--secondary-text-color": "#6f6f6b",
        "--primary-color": "#1a1a19",
        "--success-color": "#3f8f5a",
        "--error-color": "#c9473a",
        "--halcyon-gap": "1.4",
        "--halcyon-pad": "1.3",
        "--halcyon-round": "0.6",
        "--halcyon-surface": "#ffffff",
        "--halcyon-surface-2": "#f4f4f2",
        "--halcyon-surface-3": "#eaeae6",
        "--halcyon-text": "#1a1a19",
        "--halcyon-strong": "#111111",
        "--halcyon-text-2": "#4b4b47",
        "--halcyon-muted": "#6f6f6b",
        "--halcyon-line": "rgba(0, 0, 0, 0.08)",
        "--halcyon-accent": "#1a1a19",
        "--halcyon-accent-text": "#1a1a19",
        "--halcyon-on": "#1a1a19",
        "--halcyon-on-ink": "#ffffff",
        "--halcyon-on-shadow": "0 6px 18px rgba(0, 0, 0, 0.18)",
        "--state-active-color": "#1a1a19",
        "--hx-g": "linear-gradient(135deg, rgb(26, 26, 25), rgb(58, 58, 55))",
    },
    "Halcyon Tactile Dark": {
        "colorScheme": "dark",
        "--ha-card-background": "#27292e",
        "--primary-text-color": "#e9eaec",
        "--secondary-text-color": "#a9adb5",
        "--primary-color": "#f08a4b",
        "--success-color": "#7ccf8a",
        "--error-color": "#ff7a70",
        "--halcyon-gap": "1.15",
        "--halcyon-pad": "1.12",
        "--halcyon-round": "1.1",
        "--halcyon-surface": "#27292e",
        "--halcyon-surface-2": "#2f3237",
        "--halcyon-surface-3": "#35383e",
        "--halcyon-text": "#e9eaec",
        "--halcyon-strong": "#ffffff",
        "--halcyon-text-2": "#c7cad0",
        "--halcyon-muted": "#9a9fa8",
        "--halcyon-line": "rgba(255, 255, 255, 0.08)",
        "--halcyon-accent": "#f08a4b",
        "--halcyon-accent-text": "#f5a06a",
        "--halcyon-ink": "#0f1222",
        "--halcyon-on": "#30333a",
        "--halcyon-on-ink": "#f5a06a",
        "--halcyon-on-shadow": "0 8px 20px rgba(0, 0, 0, 0.35)",
        "--state-active-color": "#f08a4b",
        "--hx-g": "linear-gradient(135deg, rgb(48, 51, 58), rgb(66, 70, 78))",
    },
    "Home Assistant": {
        "colorScheme": "light",
        "--ha-card-background": "#ffffff",
        "--primary-text-color": "#212121",
        "--secondary-text-color": "#727272",
        "--primary-color": "#03a9f4",
        "--state-active-color": "#03a9f4",
        "--success-color": "#4caf50",
        "--error-color": "#f44336",
        "--primary-background-color": "#fafafa",
    },
}

WARNINGS = [
    "power_failure", "low_battery", "ups_failed", "on_battery", "battery_test_in_progress",
    "bypass_active", "communication_lost", "going_shutdown", "overtemperature", "overload",
    "epo_active", "main_neutral_loss", "main_phase_error", "site_fault", "bypass_abnormal",
    "bypass_phase_error", "battery_open", "battery_overcharge", "overload_warning", "fan_lock",
    "maintain_cover_open", "charger_fault",
]


def synthetic_states() -> dict:
    values = {
        "manufacturer": ("DEMO", ""), "model": ("Demo UPS", ""), "firmware": ("1.0", ""),
        "serial_number": ("DEMO-0001", ""), "mode": ("line", ""), "topology": ("online", ""),
        "battery_level": ("87", "%"), "battery_status": ("normal", ""),
        "battery_test_result": ("no_failure", ""), "battery_runtime": ("3725", "s"),
        "battery_voltage_positive": ("39.7", "V"), "battery_voltage_negative": ("unavailable", "V"),
        "temperature": ("26.8", "°C"), "input_frequency": ("50.0", "Hz"),
        "bypass_frequency": ("50.0", "Hz"), "bypass_voltage": ("240.0", "V"),
        "input_phases": ("1", ""), "output_phases": ("1", ""), "battery_cells": ("3", ""),
        "rated_apparent_power": ("1500", "VA"), "rated_active_power": ("1500", "W"),
        "output_load_r": ("87", "%"), "input_voltage_r": ("239.6", "V"),
        "output_voltage_r": ("230.6", "V"), "output_current_r": ("1.4", "A"),
        "output_real_power_r": ("100", "W"), "output_apparent_power_r": ("300", "VA"),
    }
    states = {}
    for role, (state, unit) in values.items():
        attributes = {"unit_of_measurement": unit} if unit else {}
        states[f"sensor.powerwalker_ups_{role}"] = {"state": state, "attributes": attributes}
    for role in WARNINGS:
        states[f"binary_sensor.powerwalker_ups_warning_{role}"] = {"state": "off", "attributes": {}}
    return states


MEASURE_JS = r'''async ({profile, states, config, width, language, waitMs, sampleWave}) => {
  const card = document.getElementById("card");
  const root = document.documentElement;
  for (const prop of Array.from(root.style)) {
    if (prop.startsWith("--")) root.style.removeProperty(prop);
  }
  if (profile.colorScheme) root.style.colorScheme = profile.colorScheme;
  for (const [key, value] of Object.entries(profile)) {
    if (key === "colorScheme") continue;
    root.style.setProperty(key, String(value));
  }
  document.getElementById("stage").style.width = `${width}px`;
  card.setConfig(config);
  let wsCalls = 0;
  card.hass = {
    states,
    language,
    locale: { language: language === "pl" ? "pl-PL" : "en-US", time_format: "24" },
    entities: {},
    devices: {},
    callWS: () => { wsCalls += 1; return Promise.resolve({}); },
  };
  await new Promise((resolve) => setTimeout(resolve, waitMs));
  const rootEl = card.shadowRoot;
  const q = (selector) => rootEl.querySelector(selector);
  const qa = (selector) => [...rootEl.querySelectorAll(selector)];
  const visible = (el) => !!el && getComputedStyle(el).display !== "none" && el.getClientRects().length > 0;
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: +r.x.toFixed(3), y: +r.y.toFixed(3), left: +r.left.toFixed(3), right: +r.right.toFixed(3),
      top: +r.top.toFixed(3), bottom: +r.bottom.toFixed(3), width: +r.width.toFixed(3), height: +r.height.toFixed(3),
    };
  };
  const within = (inner, outer, tolerance = 1) => !!inner && !!outer &&
    inner.left >= outer.left - tolerance && inner.right <= outer.right + tolerance &&
    inner.top >= outer.top - tolerance && inner.bottom <= outer.bottom + tolerance;
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;left:0;top:0;";
  rootEl.appendChild(probe);
  const resolveStyle = (css) => {
    probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;left:0;top:0;" + css;
    const cs = getComputedStyle(probe);
    return { backgroundColor: cs.backgroundColor, backgroundImage: cs.backgroundImage, color: cs.color, boxShadow: cs.boxShadow };
  };
  const expectedNeutral = resolveStyle("background-color:var(--pw-surface-tile);background-image:none;color:var(--pw-ink);box-shadow:var(--pw-tile-shadow);");
  const expectedActive = resolveStyle("background-color:var(--pw-active-bg);background-image:var(--pw-active-gradient);color:var(--pw-active-ink);box-shadow:var(--pw-active-shadow);");
  const expectedErrorDot = resolveStyle("background-color:var(--pw-error-dot);").backgroundColor;
  const expectedLiveDot = resolveStyle("background-color:var(--pw-live-dot);").backgroundColor;
  const expectedMuted = resolveStyle("background-color:var(--pw-ink-muted);").backgroundColor;
  const expectedStrong = resolveStyle("background-color:var(--pw-ink-strong);").backgroundColor;
  const resolveOnTile = (tile, css) => {
    const tileProbe = document.createElement("span");
    tileProbe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;" + css;
    tile.appendChild(tileProbe);
    const value = getComputedStyle(tileProbe).backgroundColor;
    tileProbe.remove();
    return value;
  };

  const runtime = q(".pw-runtime-tile");
  const runtimeHeadEl = runtime.querySelector(".pw-tile-head");
  const runtimeMain = q(".pw-runtime-main");
  const runtimeClockEl = q(".pw-runtime-clock");
  const runtimeEmptyEl = q(".pw-runtime-empty");
  const runtimeMainStyle = getComputedStyle(runtimeMain);
  const rtc = getComputedStyle(runtime);
  const runtimeRect = rect(runtime), runtimeHeadRect = rect(runtimeHeadEl), runtimeMainRect = rect(runtimeMain);
  const runtimeClockRect = rect(runtimeClockEl), runtimeEmptyRect = rect(runtimeEmptyEl);
  const clockVisible = visible(runtimeClockEl);
  const load = q(".pw-load-tile");
  const loadStyle = getComputedStyle(load);
  const runtimeData = {
    attr: runtime.getAttribute("data-on-battery"), state: runtime.getAttribute("data-state"),
    backgroundColor: rtc.backgroundColor, backgroundImage: rtc.backgroundImage, color: rtc.color,
    boxShadow: rtc.boxShadow, padding: rtc.padding, minHeight: rtc.minHeight, rect: runtimeRect,
    loadBackgroundColor: loadStyle.backgroundColor, loadColor: loadStyle.color, loadBoxShadow: loadStyle.boxShadow,
    loadRect: rect(load),
    paddingTop: parseFloat(rtc.paddingTop), paddingBottom: parseFloat(rtc.paddingBottom),
    gap: parseFloat(rtc.gap), headRect: runtimeHeadRect, mainRect: runtimeMainRect,
    clockRect: runtimeClockRect, emptyRect: runtimeEmptyRect, clockVisible,
    mainPaddingTop: parseFloat(runtimeMainStyle.paddingTop), mainPaddingBottom: parseFloat(runtimeMainStyle.paddingBottom),
    mainMinHeight: runtimeMainStyle.minHeight, mainDisplay: runtimeMainStyle.display,
    mainAlignItems: runtimeMainStyle.alignItems, mainJustifyContent: runtimeMainStyle.justifyContent,
    clockMargin: getComputedStyle(runtimeClockEl).margin, emptyMargin: getComputedStyle(runtimeEmptyEl).margin,
    topInset: +(runtimeHeadRect.top - runtimeRect.top).toFixed(3),
    headToMainGap: +(runtimeMainRect.top - runtimeHeadRect.bottom).toFixed(3),
    headToClockGap: +(runtimeClockRect.top - runtimeHeadRect.bottom).toFixed(3),
    bottomInset: +((clockVisible ? runtimeRect.bottom - runtimeClockRect.bottom : runtimeRect.bottom - runtimeEmptyRect.bottom)).toFixed(3),
    overflow: runtime.scrollWidth > runtime.clientWidth + 1 || runtime.scrollHeight > runtime.clientHeight + 1,
  };
  const loadRect = rect(load);
  const loadPadding = {
    top: parseFloat(loadStyle.paddingTop), bottom: parseFloat(loadStyle.paddingBottom),
    left: parseFloat(loadStyle.paddingLeft), right: parseFloat(loadStyle.paddingRight),
  };
  const loadContent = {
    left: loadRect.left + loadPadding.left, right: loadRect.right - loadPadding.right,
    top: loadRect.top + loadPadding.top, bottom: loadRect.bottom - loadPadding.bottom,
  };
  const loadHeadRect = rect(load.querySelector(".pw-tile-head"));
  const loadReadingEl = load.querySelector(".pw-load-reading");
  const loadReadingRect = rect(loadReadingEl);
  const loadGauge = load.querySelector(".pw-gauge-wrap");
  const loadGaugeStyle = getComputedStyle(loadGauge);
  const loadGaugeRect = rect(loadGauge);
  const loadGaugeSvgRect = rect(load.querySelector(".pw-gauge-svg"));
  const overlaps = (a, b) => a.left < b.right - 0.1 && a.right > b.left + 0.1 && a.top < b.bottom - 0.1 && a.bottom > b.top + 0.1;
  const loadData = {
    tileRect: loadRect, content: loadContent, padding: loadPadding, headRect: loadHeadRect,
    readingRect: loadReadingRect, readingText: loadReadingEl.textContent,
    gaugeRect: loadGaugeRect, gaugeSvgRect: loadGaugeSvgRect, gaugeWidthCss: loadGaugeStyle.width,
    gaugeAlignSelf: loadGaugeStyle.alignSelf, gaugeJustifySelf: loadGaugeStyle.justifySelf,
    gaugeCenterOffsetY: +(((loadGaugeRect.top + loadGaugeRect.bottom) / 2) - ((loadContent.top + loadContent.bottom) / 2)).toFixed(3),
    gaugeTopMargin: +(loadGaugeRect.top - loadContent.top).toFixed(3),
    gaugeBottomMargin: +(loadContent.bottom - loadGaugeRect.bottom).toFixed(3),
    gaugeRightGap: +(loadContent.right - loadGaugeRect.right).toFixed(3),
    gaugeSizeRatio: +(loadGaugeRect.width / loadRect.width).toFixed(3),
    columnGap: parseFloat(loadStyle.columnGap),
    readingGaugeGap: +(loadGaugeRect.left - loadReadingRect.right).toFixed(3),
    headGaugeOverlap: overlaps(loadHeadRect, loadGaugeRect),
    readingGaugeOverlap: overlaps(loadReadingRect, loadGaugeRect),
    readingTextOverflow: loadReadingEl.scrollWidth > loadReadingEl.clientWidth + 1,
    gaugeInsideContent: within(loadGaugeRect, loadContent, 0.5),
    gaugeSvgMatches: Math.abs(loadGaugeSvgRect.width - loadGaugeRect.width) <= 0.1 && Math.abs(loadGaugeSvgRect.height - loadGaugeRect.height) <= 0.1,
    activeTicks: loadGauge.getAttribute("data-active-ticks"),
    overflow: load.scrollWidth > load.clientWidth + 1 || load.scrollHeight > load.clientHeight + 1,
  };

  const pill = q(".pw-battery-health");
  const connection = q(".pw-connection");
  const pillStyle = getComputedStyle(pill);
  const connStyle = getComputedStyle(connection);
  const styleProps = [
    "display", "minHeight", "paddingLeft", "paddingRight", "paddingTop", "paddingBottom",
    "borderRadius", "backgroundColor", "color", "fontFamily", "fontSize", "fontWeight",
    "lineHeight", "letterSpacing", "textTransform", "boxShadow", "gap", "borderTopWidth", "borderTopStyle",
  ];
  const extractStyle = (style) => Object.fromEntries(styleProps.map((prop) => [prop, style[prop]]));
  const pillDot = pill.querySelector(".pw-pill-dot");
  const connDot = connection.querySelector(".pw-pill-dot");
  const pillData = {
    visible: visible(pill), text: pill.textContent, tone: pill.getAttribute("data-tone"),
    disabled: pill.disabled, ariaLabel: pill.getAttribute("aria-label"), rect: rect(pill),
    style: extractStyle(pillStyle), connectionStyle: extractStyle(connStyle),
    dot: { width: getComputedStyle(pillDot).width, height: getComputedStyle(pillDot).height, borderRadius: getComputedStyle(pillDot).borderRadius, backgroundColor: getComputedStyle(pillDot).backgroundColor },
    connectionDot: { width: getComputedStyle(connDot).width, height: getComputedStyle(connDot).height, borderRadius: getComputedStyle(connDot).borderRadius, backgroundColor: getComputedStyle(connDot).backgroundColor },
    connectionVisible: visible(connection), connectionHeight: rect(connection).height,
  };

  const tile = q(".pw-battery-tile");
  const expectedTint = resolveOnTile(tile, "background-color:var(--pw-battery-tint);");
  const expectedOff = resolveOnTile(tile, "background-color:var(--pw-segment-off);");
  const head = q(".pw-battery-tile .pw-tile-head");
  const main = q(".pw-battery-main");
  const reading = q(".pw-battery-reading");
  const meter = q(".pw-battery-meter");
  const segmentsWrap = q(".pw-battery-segments");
  const segments = qa(".pw-battery-segment");
  const batteryRect = rect(tile), headRect = rect(head), readingRect = rect(reading), meterRect = rect(meter);
  const segmentRects = segments.map(rect);
  const segmentWidths = segmentRects.map((r) => r.width);
  const segmentHeights = segmentRects.map((r) => r.height);
  const uniqueRows = [...new Set(segments.map((segment) => segment.offsetTop))];
  const uniqueLefts = [...new Set(segmentRects.map((r) => Math.round(r.left * 10) / 10))];
  const batteryData = {
    rect: batteryRect, headRect, mainRect: rect(main), readingRect, meterRect,
    loadRect: rect(load),
    topGap: +(readingRect.top - headRect.bottom).toFixed(3),
    bottomGap: +(meterRect.top - readingRect.bottom).toFixed(3),
    horizontalDelta: +Math.abs(readingRect.left - headRect.left).toFixed(3),
    readingText: reading.textContent,
    text: tile.textContent,
    hasStatusDescription: !!q(".pw-battery-status") || tile.textContent.includes("Bateria w stanie normalnym"),
    hasTestTile: !!q(".pw-test-result-tile") || !!q('.pw-tile-grid [data-role="battery_test_result"]'),
    segmentCount: segments.length,
    filledCount: segments.filter((segment) => segment.classList.contains("is-filled")).length,
    meterFillCount: meter.getAttribute("data-fill-count"),
    meterState: meter.getAttribute("data-state"),
    tileState: tile.getAttribute("data-state"),
    segmentRows: uniqueRows.length, segmentColumns: uniqueLefts.length,
    segmentSquare: {
      minWidth: Math.min(...segmentWidths), maxWidth: Math.max(...segmentWidths),
      minHeight: Math.min(...segmentHeights), maxHeight: Math.max(...segmentHeights),
      aspectDelta: Math.max(...segmentRects.map((r) => Math.abs(r.width - r.height))),
    },
    squaresInsideTile: segmentRects.every((r) => within(r, batteryRect, 0.5)),
    squaresAlignWithMeter: segmentRects.every((r) => r.left >= meterRect.left - 0.5 && r.right <= meterRect.right + 0.5 && r.bottom <= meterRect.bottom + 0.5),
    readingInsideTile: within(readingRect, batteryRect, 0.5) && within(headRect, batteryRect, 0.5) && within(meterRect, batteryRect, 0.5),
    padding: getComputedStyle(tile).padding,
    minHeight: getComputedStyle(tile).minHeight,
    overflow: tile.scrollWidth > tile.clientWidth + 1 || tile.scrollHeight > tile.clientHeight + 1 || reading.scrollWidth > reading.clientWidth + 1,
    expectedTint, expectedOff,
    wave: segments.map((segment) => {
      const cs = getComputedStyle(segment);
      return {
        name: cs.animationName, duration: cs.animationDuration, timing: cs.animationTimingFunction,
        iteration: cs.animationIterationCount, delay: cs.animationDelay, filter: cs.filter, transform: cs.transform, backgroundColor: cs.backgroundColor,
      };
    }),
  };

  const detailsGrid = q(".pw-battery-details-grid");
  const positiveVoltage = q('[data-role="battery_voltage_positive"]');
  const details = {
    gridRect: rect(detailsGrid),
    columnGap: parseFloat(getComputedStyle(detailsGrid).columnGap),
    reserveSlot: detailsGrid.getAttribute("data-reserve-test-slot"),
    positiveRect: rect(positiveVoltage),
    positiveVisible: visible(positiveVoltage),
    positiveMetricFont: getComputedStyle(positiveVoltage.querySelector(".pw-metric-value")).fontSize,
  };

  const cardBox = q("ha-card.pw-card");
  const rootDiv = q(".pw-root");
  const topRow = q(".pw-top-row");
  const runtimeHead = runtime.querySelector(".pw-tile-head");
  const runtimeClock = runtime.querySelector(".pw-runtime-clock");
  const layout = {
    cardOverflow: cardBox.scrollWidth > cardBox.clientWidth + 1,
    rootOverflow: rootDiv.scrollWidth > rootDiv.clientWidth + 1,
    topRowOverflow: topRow.scrollWidth > topRow.clientWidth + 1,
    pillInsideTopRow: within(rect(pill), rect(topRow), 1),
    runtimeInsideTile: within(rect(runtimeHead), runtimeData.rect, 1) && within(rect(runtimeClock), runtimeData.rect, 1),
    batteryInsideTile: within(readingRect, batteryRect, 1) && within(meterRect, batteryRect, 1),
  };

  let waveSample = null;
  if (sampleWave) {
    const anims = segments.map((segment) => segment.getAnimations().find((animation) => animation.animationName === "pw-battery-wave"));
    anims.forEach((animation) => animation.pause());
    const brightness = (segment) => {
      const value = getComputedStyle(segment).filter.match(/brightness\(([-0-9.eE]+)\)/);
      return value ? Number(value[1]) : null;
    };
    const readAt = (t) => {
      anims.forEach((animation) => { animation.currentTime = t; });
      return segments.map(brightness);
    };
    const beforeCount = segments.filter((segment) => segment.classList.contains("is-filled")).length;
    const beforeFill = meter.getAttribute("data-fill-count");
    const beforeOrder = segments.map((segment) => segment.className).join("|");
    const callsBefore = wsCalls;
    let mutations = 0;
    const observer = new MutationObserver((records) => { mutations += records.length; });
    observer.observe(segmentsWrap, { subtree: true, childList: true, attributes: true, characterData: true });
    const samples = [];
    for (let t = 0; t <= 3200; t += 100) {
      const filters = readAt(t);
      const bg0 = getComputedStyle(segments[0]).backgroundColor;
      const bg99 = getComputedStyle(segments[99]).backgroundColor;
      samples.push({ t, filters, bg0, bg99 });
    }
    const variations = segments.map((_, index) => {
      const values = samples.map((sample) => sample.filters[index]);
      const max = Math.max(...values), min = Math.min(...values);
      let maxStep = 0;
      for (let i = 1; i < values.length; i += 1) maxStep = Math.max(maxStep, Math.abs(values[i] - values[i - 1]));
      return { min, max, start: values[0], end: values[values.length - 1], maxStep };
    });
    const direction = [1600, 2050, 2455].map((t) => {
      const row = readAt(t).slice(0, 20);
      const peak = Math.max(...row);
      return { t, peakIndex: row.indexOf(peak), peak: +peak.toFixed(4), left: +row[0].toFixed(4), right: +row[19].toFixed(4) };
    });
    const rowPeakTimes = [1600, 1760, 1920, 2080, 2240];
    const rowMatrix = rowPeakTimes.map((t) => {
      const all = readAt(t);
      return [0, 1, 2, 3, 4].map((row) => +all[row * 20].toFixed(4));
    });
    const delayMs = segments.map((segment) => parseFloat(getComputedStyle(segment).animationDelay) * 1000);
    const restRects = [], peakRects = [];
    for (let i = 0; i < segments.length; i += 1) {
      anims[i].currentTime = delayMs[i];
      restRects.push(segments[i].getBoundingClientRect());
      const col = i % 20, row = Math.floor(i / 20);
      anims[i].currentTime = 1600 + col * 45 + row * 160;
      peakRects.push(segments[i].getBoundingClientRect());
    }
    const rectLifts = segments.map((_, i) => +(restRects[i].top - peakRects[i].top).toFixed(3));
    const rectRowLifts = rectLifts.filter((_, i) => i % 20 === 0);
    const rectRowMatrix = [1600, 1760, 1920, 2080, 2240].map((t) => {
      anims.forEach((animation) => { animation.currentTime = t; });
      return [0, 1, 2, 3, 4].map((row) => +(restRects[row * 20].top - segments[row * 20].getBoundingClientRect().top).toFixed(3));
    });
    const rectDirection = [1600, 2050, 2455].map((t) => {
      anims.forEach((animation) => { animation.currentTime = t; });
      const row = segments.slice(0, 20).map((segment) => segment.getBoundingClientRect().top);
      const minTop = Math.min(...row);
      return { t, peakIndices: row.map((value, index) => Math.abs(value - minTop) < 0.01 ? index : null).filter((value) => value !== null), leftTop: +row[0].toFixed(3), rightTop: +row[19].toFixed(3) };
    });
    const liftSeries = [];
    for (let t = 0; t <= 3200; t += 100) {
      anims.forEach((animation) => { animation.currentTime = t; });
      liftSeries.push(+(restRects[0].top - segments[0].getBoundingClientRect().top).toFixed(3));
    }
    let rectMaxStep = 0;
    for (let i = 1; i < liftSeries.length; i += 1) rectMaxStep = Math.max(rectMaxStep, Math.abs(liftSeries[i] - liftSeries[i - 1]));
    const peakWidthDelta = Math.max(...peakRects.map((r, i) => Math.abs(r.width - restRects[i].width)));
    const peakHeightDelta = Math.max(...peakRects.map((r, i) => Math.abs(r.height - restRects[i].height)));
    const peakInsideTile = peakRects.every((r) => r.top >= batteryRect.top - 0.5 && r.bottom <= batteryRect.bottom + 0.5 && r.left >= batteryRect.left - 0.5 && r.right <= batteryRect.right + 0.5);
    const peakClearanceAboveReading = Math.min(...peakRects.map((r) => r.top - readingRect.bottom));
    let minRowGap = Infinity;
    for (const t of [0, 800, 1600, 1760, 1920, 2080, 2240, 3095, 3200]) {
      anims.forEach((animation) => { animation.currentTime = t; });
      const rects = segments.map((segment) => segment.getBoundingClientRect());
      for (let row = 0; row < 4; row += 1) {
        for (let col = 0; col < 20; col += 1) {
          minRowGap = Math.min(minRowGap, rects[(row + 1) * 20 + col].top - rects[row * 20 + col].bottom);
        }
      }
    }
    const afterCount = segments.filter((segment) => segment.classList.contains("is-filled")).length;
    const afterFill = meter.getAttribute("data-fill-count");
    const afterOrder = segments.map((segment) => segment.className).join("|");
    observer.disconnect();
    anims.forEach((animation) => { animation.currentTime = 0; animation.play(); });
    await new Promise((resolve) => setTimeout(resolve, 60));
    waveSample = {
      variationMin: Math.min(...variations.map((item) => item.max - item.min)),
      overallMin: Math.min(...samples.flatMap((sample) => sample.filters)),
      overallMax: Math.max(...samples.flatMap((sample) => sample.filters)),
      wrapStart: variations[0].start, wrapEnd: variations[0].end,
      maxStep: Math.max(...variations.map((item) => item.maxStep)),
      direction, rowPeakTimes, rowMatrix,
      rectLiftMin: Math.min(...rectLifts), rectLiftMax: Math.max(...rectLifts), rectLifts, rectRowLifts,
      rectRowMatrix, rectDirection, liftSeries, rectMaxStep, peakWidthDelta: +peakWidthDelta.toFixed(3), peakHeightDelta: +peakHeightDelta.toFixed(3),
      peakInsideTile, peakClearanceAboveReading: +peakClearanceAboveReading.toFixed(3), minRowGap: +minRowGap.toFixed(3),
      tileOverflow: tile.scrollWidth > tile.clientWidth + 1 || tile.scrollHeight > tile.clientHeight + 1,
      bg0Values: [...new Set(samples.map((sample) => sample.bg0))],
      bg99Values: [...new Set(samples.map((sample) => sample.bg99))],
      beforeCount, afterCount, beforeFill, afterFill, beforeOrder, afterOrder, mutations,
      callsBefore, callsAfter: wsCalls,
    };
  }
  probe.remove();
  return { runtime: runtimeData, load: loadData, pill: pillData, battery: batteryData, details, layout, waveSample, expectedNeutral, expectedActive, expectedErrorDot, expectedLiveDot, expectedMuted, expectedStrong };
}'''


def delay_seconds(value: str) -> float:
    value = value.strip()
    if value.endswith("ms"):
        return float(value[:-2]) / 1000.0
    if value.endswith("s"):
        return float(value[:-1])
    raise ValueError(f"unsupported delay {value!r}")


def parse_rgb(value: str) -> tuple[float, float, float]:
    match = re.match(r"rgba?\(([^)]+)\)", value)
    if match:
        parts = [float(part.strip()) for part in match.group(1).split(",")[:3]]
        return parts[0], parts[1], parts[2]
    match = re.match(r"color\(srgb\s+([^)]+)\)", value)
    if match:
        parts = [float(part.strip()) for part in match.group(1).split()[:3]]
        return parts[0] * 255.0, parts[1] * 255.0, parts[2] * 255.0
    raise ValueError(f"unsupported colour {value!r}")


def luminance(value: str) -> float:
    def channel(part: float) -> float:
        part = part / 255.0
        return part / 12.92 if part <= 0.04045 else ((part + 0.055) / 1.055) ** 2.4
    r, g, b = (channel(part) for part in parse_rgb(value))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(first: str, second: str) -> float:
    high, low = sorted((luminance(first), luminance(second)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def main() -> int:
    passed = 0
    failures: list[str] = []

    def check(condition: bool, message: str) -> None:
        nonlocal passed
        if condition:
            passed += 1
        else:
            failures.append(message)

    base_states = synthetic_states()
    base_config = {"type": "custom:powerwalker-ups-card", "name": "PowerWalker UPS"}
    html = '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0}</style></head><body><div id="stage"><powerwalker-ups-card id="card"></powerwalker-ups-card></div></body></html>'

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            page = browser.new_page(viewport={"width": 1600, "height": 1600})
            page_errors: list[str] = []
            console_errors: list[str] = []
            page.on("pageerror", lambda error: page_errors.append(str(error)))
            page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
            page.set_content(html, wait_until="load")
            page.add_script_tag(path=str(CARD))

            def measure(theme: str, states=None, config=None, width: int = 390, language: str = "pl", wait_ms: int = 330, sample_wave: bool = False):
                return page.evaluate(MEASURE_JS, {
                    "profile": THEMES[theme], "states": base_states if states is None else states,
                    "config": base_config if config is None else config, "width": width, "language": language,
                    "waitMs": wait_ms, "sampleWave": sample_wave,
                })

            # Matrix A: normal line operation. Every theme × width is checked for the full visual contract.
            normal_results = {}
            for theme in THEMES:
                for width in WIDTHS:
                    label = f"{theme} / {width}px / line"
                    result = measure(theme, width=width, sample_wave=True)
                    normal_results[(theme, width)] = result
                    runtime = result["runtime"]
                    check(runtime["attr"] == "false", f"{label}: runtime on-battery flag is false during line operation")
                    check(runtime["backgroundColor"] == result["expectedNeutral"]["backgroundColor"] == runtime["loadBackgroundColor"], f"{label}: runtime background equals a standard tile ({runtime['backgroundColor']} vs {runtime['loadBackgroundColor']})")
                    check(runtime["backgroundImage"] == "none", f"{label}: runtime has no gradient during line operation")
                    check(runtime["color"] == result["expectedNeutral"]["color"] == runtime["loadColor"], f"{label}: runtime text uses the standard tile ink")
                    check(runtime["boxShadow"] == result["expectedNeutral"]["boxShadow"] == runtime["loadBoxShadow"], f"{label}: runtime shadow equals a standard tile")
                    check(runtime["minHeight"] == "96px", f"{label}: runtime minimum height is unchanged")
                    halcyon_gap = float(THEMES[theme].get("--halcyon-gap", 1))
                    expected_gap = 12 * halcyon_gap
                    expected_runtime_gap = 5 * halcyon_gap
                    check(runtime["mainDisplay"] == "flex" and runtime["mainAlignItems"] == "center" and runtime["mainJustifyContent"] == "center" and runtime["mainMinHeight"] == "0px", f"{label}: runtime-main is a centred flexible wrapper")
                    check(abs(runtime["mainPaddingTop"] - expected_gap) <= 0.03 and abs(runtime["mainPaddingBottom"] - expected_gap) <= 0.03, f"{label}: runtime-main padding-block equals the shared Halcyon gap ({runtime['mainPaddingTop']}/{runtime['mainPaddingBottom']} vs {expected_gap})")
                    check(abs(runtime["gap"] - expected_runtime_gap) <= 0.03, f"{label}: runtime tile gap scales with Halcyon ({runtime['gap']} vs {expected_runtime_gap})")
                    check(runtime["clockMargin"] == "0px" and runtime["emptyMargin"] == "0px", f"{label}: runtime clock and empty state use zero auto margins")
                    check(abs(runtime["topInset"] - runtime["paddingTop"]) <= 0.03 and abs(runtime["headToMainGap"] - runtime["gap"]) <= 0.03, f"{label}: runtime head sits at the tile padding and is separated from main by the tile gap")
                    check(abs(runtime["headToClockGap"] - (runtime["gap"] + runtime["mainPaddingTop"])) <= 0.03, f"{label}: clock top spacing combines tile gap and runtime-main padding")
                    check(abs(runtime["bottomInset"] - (runtime["paddingBottom"] + runtime["mainPaddingBottom"])) <= 0.03, f"{label}: clock bottom spacing combines runtime-main padding and tile padding")
                    check(abs(runtime["rect"]["height"] - (runtime["paddingTop"] + runtime["headRect"]["height"] + runtime["gap"] + runtime["mainRect"]["height"] + runtime["paddingBottom"])) <= 0.3, f"{label}: runtime height is content-driven by the padded wrapper")
                    check(runtime["rect"]["height"] > 96 and not runtime["overflow"], f"{label}: runtime tile gains breathing room without overflow")

                    load = result["load"]
                    check(abs(load["gaugeCenterOffsetY"]) <= 0.5, f"{label}: load gauge is centred vertically in the content area ({load['gaugeCenterOffsetY']})")
                    check(load["gaugeTopMargin"] >= 16 and load["gaugeBottomMargin"] >= 16 and abs(load["gaugeTopMargin"] - load["gaugeBottomMargin"]) <= 0.5, f"{label}: load gauge keeps balanced top/bottom margins ({load['gaugeTopMargin']}/{load['gaugeBottomMargin']})")
                    check(abs(load["gaugeRightGap"]) <= 0.5 and load["gaugeAlignSelf"] == "center" and load["gaugeJustifySelf"] == "end", f"{label}: load gauge stays right-aligned and vertically centred")
                    check(load["gaugeInsideContent"] and load["gaugeSvgMatches"] and not load["overflow"], f"{label}: load gauge fits its content area without clipping")
                    check(load["gaugeSizeRatio"] >= 0.24, f"{label}: load gauge uses a clearly larger share of tile width ({load['gaugeSizeRatio']})")
                    minimum_gauge = {360: 44, 390: 50, 640: 80, 1440: 140}[width]
                    check(load["gaugeRect"]["width"] >= minimum_gauge and abs(load["gaugeRect"]["width"] - load["gaugeRect"]["height"]) <= 0.1, f"{label}: load gauge diameter is at least {minimum_gauge}px and square ({load['gaugeRect']['width']})")
                    check(not load["headGaugeOverlap"] and not load["readingGaugeOverlap"] and not load["readingTextOverflow"], f"{label}: load gauge does not collide with the label or reading")
                    check(load["readingGaugeGap"] >= load["columnGap"] - 0.1 and load["activeTicks"] == "21" and "87" in load["readingText"], f"{label}: load reading, 24-tick state and column gap remain intact")

                    pill = result["pill"]
                    check(pill["visible"], f"{label}: battery health pill is visible in the header")
                    check(pill["text"] == "Bateria OK" and pill["tone"] == "ok", f"{label}: passing test shows Bateria OK with ok tone")
                    check(pill["rect"]["height"] == pill["connectionHeight"], f"{label}: pill height matches Połączono")
                    for prop in ("display", "minHeight", "paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "borderRadius", "backgroundColor", "color", "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "textTransform", "boxShadow", "gap", "borderTopWidth", "borderTopStyle"):
                        check(pill["style"][prop] == pill["connectionStyle"][prop], f"{label}: Bateria OK {prop} matches Połączono ({pill['style'][prop]} vs {pill['connectionStyle'][prop]})")
                    check(pill["dot"]["width"] == pill["connectionDot"]["width"] and pill["dot"]["height"] == pill["connectionDot"]["height"] and pill["dot"]["borderRadius"] == pill["connectionDot"]["borderRadius"], f"{label}: battery pill dot geometry matches connection dot")
                    check(pill["dot"]["backgroundColor"] == pill["connectionDot"]["backgroundColor"] == result["expectedLiveDot"], f"{label}: battery pill dot uses the live green token")
                    check("Brak błędów" not in pill["text"], f"{label}: pill does not repeat Brak błędów")

                    details = result["details"]
                    check(details["positiveVisible"], f"{label}: battery voltage tile remains visible")
                    check(details["reserveSlot"] == "true", f"{label}: visible test tile reserves its old grid slot")
                    two_tracks = details["gridRect"]["width"] + 0.2 >= 320 + details["columnGap"]
                    expected_positive_width = (details["gridRect"]["width"] - details["columnGap"]) / 2 if two_tracks else details["gridRect"]["width"]
                    check(abs(details["positiveRect"]["width"] - expected_positive_width) <= 0.6, f"{label}: remaining battery voltage tile keeps its old auto-fit track ({details['positiveRect']['width']} vs {expected_positive_width:.2f})")

                    battery = result["battery"]
                    check(not battery["hasStatusDescription"] and not battery["hasTestTile"], f"{label}: battery description and full test tile are absent")
                    check(battery["readingText"].replace(" ", "") == "87%", f"{label}: battery reading remains 87%")
                    check(abs(battery["topGap"] - battery["bottomGap"]) <= 0.5, f"{label}: battery value is centred between title and meter ({battery['topGap']} vs {battery['bottomGap']})")
                    check(battery["topGap"] > 0 and battery["bottomGap"] > 0, f"{label}: battery value has clear space above and below")
                    check(battery["horizontalDelta"] <= 0.1, f"{label}: battery value keeps left horizontal alignment")
                    check(battery["segmentCount"] == 100 and battery["filledCount"] == 87 and battery["meterFillCount"] == "87", f"{label}: 100 squares with 87 active at 87%")
                    check(battery["segmentRows"] == 5 and battery["segmentColumns"] == 20, f"{label}: meter geometrically remains 20 × 5")
                    square = battery["segmentSquare"]
                    check(square["maxWidth"] - square["minWidth"] <= 0.1 and square["maxHeight"] - square["minHeight"] <= 0.1 and square["aspectDelta"] <= 0.05, f"{label}: square sizes remain uniform")
                    check(battery["squaresInsideTile"] and battery["squaresAlignWithMeter"] and battery["readingInsideTile"] and not battery["overflow"], f"{label}: battery contents stay inside the tile without overflow")
                    check(abs(battery["rect"]["width"] - battery["loadRect"]["width"]) <= 0.5 and abs(battery["rect"]["height"] - battery["loadRect"]["height"]) <= 0.5, f"{label}: battery shares the row width/height with the load tile")
                    check(battery["minHeight"] == "152px" and battery["padding"] != "0px", f"{label}: battery minimum height and padding remain active")
                    check(result["layout"]["pillInsideTopRow"] and result["layout"]["runtimeInsideTile"] and result["layout"]["batteryInsideTile"], f"{label}: header pill, runtime and battery contents do not overlap")
                    check(not result["layout"]["cardOverflow"] and not result["layout"]["rootOverflow"] and not result["layout"]["topRowOverflow"], f"{label}: no horizontal overflow")

                    wave = battery["wave"]
                    check(all(item["name"] == "pw-battery-wave" for item in wave), f"{label}: all 100 squares run the CSS wave")
                    check(all(item["duration"] == "3.2s" and item["timing"] == "linear" and item["iteration"] == "infinite" for item in wave), f"{label}: wave is 3.2s linear infinite")
                    delays = [delay_seconds(item["delay"]) for item in wave]
                    check(len(set(round(value, 3) for value in delays)) == 100, f"{label}: all 100 squares have distinct phase offsets")
                    row0_delays = delays[:20]
                    check(all(-3.20 + 0.045 * index - 0.0001 <= value <= -3.20 + 0.045 * index + 0.0001 for index, value in enumerate(row0_delays)), f"{label}: column delay increases left → right by 45 ms")
                    for row in range(1, 5):
                        row_delays = delays[row * 20:(row + 1) * 20]
                        check(all(abs((row_delays[col] - row0_delays[col]) - row * 0.16) < 0.0005 for col in range(20)), f"{label}: row {row + 1} is staggered by {row * 160} ms across every column")
                    sample = result["waveSample"]
                    check(sample is not None, f"{label}: wave temporal sample was captured")
                    if sample:
                        check(sample["variationMin"] >= 0.12, f"{label}: every square brightens and returns (min variation {sample['variationMin']:.3f})")
                        check(sample["overallMin"] >= 0.899 and sample["overallMax"] <= 1.081, f"{label}: brightness stays subtle within 0.90–1.08")
                        check(abs(sample["wrapStart"] - sample["wrapEnd"]) <= 0.001 and sample["maxStep"] <= 0.08, f"{label}: loop wraps without flicker or jump")
                        direction = sample["direction"]
                        check([item["peakIndex"] for item in direction] == [0, 10, 19], f"{label}: peak travels left → right ({[item['peakIndex'] for item in direction]})")
                        check(direction[0]["peak"] > direction[0]["right"] and direction[-1]["peak"] > direction[-1]["left"], f"{label}: left edge peaks before the right edge")
                        matrix = sample["rowMatrix"]
                        for row in range(5):
                            check(abs(matrix[row][row] - 1.08) <= 0.002, f"{label}: row {row + 1} peaks at its staggered time ({matrix[row][row]})")
                            for earlier in range(row):
                                check(matrix[row][row] > matrix[earlier][row], f"{label}: row {row + 1} activates after row {earlier + 1}")
                        check(sample["bg0Values"] == [battery["expectedTint"]] and sample["bg99Values"] == [battery["expectedOff"]], f"{label}: animation never changes square colours or introduces new hues")
                        check(sample["beforeCount"] == sample["afterCount"] == 87 and sample["beforeFill"] == sample["afterFill"] == "87" and sample["beforeOrder"] == sample["afterOrder"], f"{label}: wave leaves active count, order and SOC untouched")
                        check(sample["mutations"] == 0, f"{label}: CSS wave causes no DOM mutations or re-renders")
                        check(sample["callsBefore"] == sample["callsAfter"], f"{label}: wave triggers no extra network or history reads")
                        check(len(sample["rectLifts"]) == 100 and sample["rectLiftMin"] >= 1.4 and sample["rectLiftMax"] <= 3.05, f"{label}: all 100 squares physically change Y position at peak ({sample['rectLiftMin']}–{sample['rectLiftMax']} px)")
                        check(sample["rectLiftMax"] - sample["rectLiftMin"] <= 0.05, f"{label}: vertical lift amplitude is uniform across the grid")
                        check(all(value >= 1.4 for value in sample["rectRowLifts"]), f"{label}: every one of the five rows lifts ({sample['rectRowLifts']})")
                        rect_matrix = sample["rectRowMatrix"]
                        for row in range(5):
                            check(abs(rect_matrix[row][row] - sample["rectLiftMax"]) <= 0.02, f"{label}: row {row + 1} reaches full vertical lift at its staggered time ({rect_matrix[row][row]})")
                            for earlier in range(row):
                                check(rect_matrix[row][row] > rect_matrix[earlier][row], f"{label}: vertical row {row + 1} moves after row {earlier + 1}")
                        rect_direction = sample["rectDirection"]
                        check([item["peakIndices"] for item in rect_direction] == [[0], [10], [19]], f"{label}: physical top position peaks travel left → right ({[item['peakIndices'] for item in rect_direction]})")
                        check(rect_direction[0]["leftTop"] < rect_direction[0]["rightTop"] and rect_direction[-1]["rightTop"] < rect_direction[-1]["leftTop"], f"{label}: left edge physically rises before right edge")
                        check(abs(sample["liftSeries"][0]) <= 0.01 and abs(sample["liftSeries"][-1]) <= 0.01 and sample["rectMaxStep"] <= 1.0, f"{label}: vertical lift loop wraps continuously without jumps (max step {sample['rectMaxStep']}px)")
                        check(min(sample["liftSeries"]) >= -0.01 and max(sample["liftSeries"]) <= sample["rectLiftMax"] + 0.01, f"{label}: vertical movement stays within the subtle lift amplitude")
                        check(sample["peakInsideTile"] and sample["peakClearanceAboveReading"] >= 2.0, f"{label}: lifted squares are not clipped and do not collide with the reading")
                        check(sample["peakWidthDelta"] <= 0.05 and sample["peakHeightDelta"] <= 0.05 and not sample["tileOverflow"], f"{label}: transform changes neither square size nor tile overflow")
                        check(sample["minRowGap"] >= 0.5, f"{label}: vertically moving rows never overlap ({sample['minRowGap']}px minimum gap)")

            # Live running animation: sample real rect tops over time without manipulating animation clocks.
            live_motion = page.evaluate(r'''async () => {
              const segments = [...document.getElementById("card").shadowRoot.querySelectorAll(".pw-battery-segment")];
              const tops = () => segments.map((segment) => segment.getBoundingClientRect().top);
              const before = tops();
              await new Promise((resolve) => setTimeout(resolve, 150));
              const after = tops();
              const deltas = before.map((value, index) => after[index] - value);
              return {
                count: segments.length,
                moving: deltas.filter((delta) => Math.abs(delta) >= 0.25).length,
                changed: deltas.filter((delta) => Math.abs(delta) > 0.01).length,
                maxDelta: Math.max(...deltas.map((delta) => Math.abs(delta))),
                running: segments.every((segment) => segment.getAnimations().some((animation) => animation.playState === "running")),
              };
            }''')
            check(live_motion["count"] == 100 and live_motion["running"], "live wave: all 100 CSS animations are running")
            check(live_motion["moving"] >= 4 and live_motion["changed"] >= 5 and live_motion["maxDelta"] >= 0.3, f"live wave: real rect tops move over 150 ms without clock manipulation ({live_motion})")

            # Matrix B: battery outage. Checked for every theme × width against the neutral baseline from matrix A.
            battery_results = {}
            for theme in THEMES:
                for width in WIDTHS:
                    label = f"{theme} / {width}px / battery"
                    states = {**base_states, "sensor.powerwalker_ups_mode": {"state": "battery", "attributes": {}}}
                    result = measure(theme, states=states, width=width)
                    battery_results[(theme, width)] = result
                    runtime = result["runtime"]
                    normal = normal_results[(theme, width)]["runtime"]
                    check(runtime["attr"] == "true" and runtime["state"] == "ok", f"{label}: battery mode activates runtime highlight")
                    check(runtime["backgroundColor"] == result["expectedActive"]["backgroundColor"], f"{label}: active runtime background restores Halcyon active role")
                    check(runtime["backgroundImage"] == result["expectedActive"]["backgroundImage"], f"{label}: active runtime gradient is restored ({runtime['backgroundImage']})")
                    if "--hx-g" in THEMES[theme]:
                        check(runtime["backgroundImage"].startswith("linear-gradient("), f"{label}: theme gradient token is visibly applied")
                    check(runtime["color"] == result["expectedActive"]["color"], f"{label}: active runtime text uses the highlighted ink")
                    check(runtime["boxShadow"] == result["expectedActive"]["boxShadow"], f"{label}: active runtime shadow is restored")
                    check(runtime["backgroundColor"] != normal["backgroundColor"], f"{label}: battery highlight differs from ordinary line tile")
                    check(runtime["padding"] == normal["padding"] and runtime["minHeight"] == normal["minHeight"] and abs(runtime["rect"]["width"] - normal["rect"]["width"]) <= 0.1 and abs(runtime["rect"]["height"] - normal["rect"]["height"]) <= 0.1, f"{label}: highlight changes no runtime dimensions or padding")
                    check(result["pill"]["text"] == "Bateria OK" and result["pill"]["tone"] == "ok", f"{label}: battery pill stays OK during an outage")
                    battery = result["battery"]
                    check(abs(battery["topGap"] - battery["bottomGap"]) <= 0.5 and battery["filledCount"] == 87, f"{label}: battery tile remains centred with unchanged SOC")
                    check(not result["layout"]["cardOverflow"] and not result["layout"]["rootOverflow"] and not result["layout"]["topRowOverflow"], f"{label}: outage layout has no overflow")

            # Matrix C: battery test error. Every theme × width must show readable failure, never green OK.
            for theme in THEMES:
                for width in WIDTHS:
                    label = f"{theme} / {width}px / battery-test-error"
                    states = {**base_states, "sensor.powerwalker_ups_battery_test_result": {"state": "failure_or_warning", "attributes": {}}}
                    result = measure(theme, states=states, width=width)
                    pill = result["pill"]
                    check(pill["text"] == "Bateria: błąd" and pill["tone"] == "danger" and "OK" not in pill["text"], f"{label}: failure shows no false OK")
                    check(pill["dot"]["backgroundColor"] == result["expectedErrorDot"] and pill["dot"]["backgroundColor"] != result["expectedLiveDot"], f"{label}: failure dot is red/error rather than green")
                    check(pill["style"]["backgroundColor"] == pill["connectionStyle"]["backgroundColor"] and pill["rect"]["height"] == pill["connectionHeight"] and pill["style"]["paddingLeft"] == pill["connectionStyle"]["paddingLeft"] and pill["style"]["borderRadius"] == pill["connectionStyle"]["borderRadius"], f"{label}: error pill keeps neutral pill geometry")
                    check(pill["style"]["color"] == result["expectedStrong"], f"{label}: error text uses strong ink")
                    check(contrast(pill["style"]["color"], pill["style"]["backgroundColor"]) >= 4.5, f"{label}: error text has readable contrast")
                    check(result["runtime"]["attr"] == "false" and result["runtime"]["backgroundImage"] == "none", f"{label}: test error does not activate runtime highlight")
                    check(not pill["visible"] or not result["layout"]["topRowOverflow"], f"{label}: error pill wraps without overflow")

            # Matrix D: unavailable and missing data. Never green OK; never active runtime without confirmed battery mode.
            for theme in THEMES:
                for width in WIDTHS:
                    label = f"{theme} / {width}px / unavailable"
                    states = {
                        **base_states,
                        "sensor.powerwalker_ups_mode": {"state": "unavailable", "attributes": {}},
                        "sensor.powerwalker_ups_battery_test_result": {"state": "unavailable", "attributes": {}},
                        "sensor.powerwalker_ups_battery_level": {"state": "unavailable", "attributes": {"unit_of_measurement": "%"}},
                        "sensor.powerwalker_ups_battery_runtime": {"state": "unavailable", "attributes": {"unit_of_measurement": "s"}},
                    }
                    result = measure(theme, states=states, width=width)
                    pill = result["pill"]
                    check(pill["text"] == "Bateria: brak danych" and pill["tone"] == "neutral" and "OK" not in pill["text"], f"{label}: unavailable test result is neutral and not OK")
                    check(pill["dot"]["backgroundColor"] == result["expectedMuted"], f"{label}: neutral pill dot uses muted ink, not green")
                    check(result["runtime"]["attr"] == "false" and result["runtime"]["backgroundColor"] == result["expectedNeutral"]["backgroundColor"] and result["runtime"]["backgroundImage"] == "none", f"{label}: unavailable mode never highlights runtime")
                    battery = result["battery"]
                    check(battery["tileState"] == "unavailable" and battery["meterState"] == "unavailable" and battery["filledCount"] == 0, f"{label}: unavailable battery tile stays honestly unavailable")
                    check(battery["readingText"] == "—" or "—" in battery["readingText"], f"{label}: unavailable battery shows a dash, not a fabricated percentage")
                    check(abs(battery["topGap"] - battery["bottomGap"]) <= 0.5, f"{label}: unavailable value remains centred")
                    check(all(item["name"] == "none" and item["filter"] == "none" and item["transform"] == "none" for item in battery["wave"]), f"{label}: unavailable squares stay static without transform or animation")
                    runtime = result["runtime"]
                    check(runtime["clockVisible"] is False and runtime["emptyMargin"] == "0px" and runtime["mainDisplay"] == "flex" and not runtime["overflow"], f"{label}: unavailable runtime keeps the padded wrapper and zero auto margins")
                    check(not result["layout"]["cardOverflow"] and not result["layout"]["rootOverflow"] and not result["layout"]["topRowOverflow"], f"{label}: unavailable layout does not overflow")

            empty = measure("Halcyon Modern", states={}, width=390)
            check(empty["pill"]["text"] == "Bateria: brak danych" and empty["pill"]["tone"] == "neutral" and empty["pill"]["disabled"] is True and "OK" not in empty["pill"]["text"], "empty card configuration never claims Bateria OK")
            check(not empty["layout"]["cardOverflow"] and not empty["layout"]["rootOverflow"], "empty card configuration does not overflow")

            for theme in THEMES:
                label = f"{theme} / 390px / missing-test-entity"
                states = {key: value for key, value in base_states.items() if key != "sensor.powerwalker_ups_battery_test_result"}
                result = measure(theme, states=states, width=390)
                check(result["pill"]["text"] == "Bateria: brak danych" and result["pill"]["tone"] == "neutral" and "OK" not in result["pill"]["text"], f"{label}: missing test entity is neutral, never OK")
                check(result["pill"]["disabled"] is True, f"{label}: missing entity pill is non-interactive")
                check(not result["layout"]["topRowOverflow"], f"{label}: missing entity pill does not overflow")

            # Other operating modes must not activate the runtime highlight.
            for theme in THEMES:
                for mode in ("bypass", "battery_test", "eco", "power_on", "stand_by", "unknown"):
                    label = f"{theme} / 390px / mode {mode}"
                    states = {**base_states, "sensor.powerwalker_ups_mode": {"state": mode, "attributes": {}}}
                    result = measure(theme, states=states, width=390)
                    check(result["runtime"]["attr"] == "false" and result["runtime"]["backgroundColor"] == result["expectedNeutral"]["backgroundColor"] and result["runtime"]["backgroundImage"] == "none", f"{label}: non-battery mode has no runtime highlight")

            # The mode entity is authoritative even when another status (communication warning) is active.
            theme = "Halcyon Modern"
            states = {
                **base_states,
                "sensor.powerwalker_ups_mode": {"state": "battery", "attributes": {}},
                "binary_sensor.powerwalker_ups_warning_communication_lost": {"state": "on", "attributes": {}},
            }
            comm_result = measure(theme, states=states, width=390)
            check(comm_result["runtime"]["attr"] == "true" and comm_result["runtime"]["backgroundColor"] == comm_result["expectedActive"]["backgroundColor"], "Halcyon Modern: runtime highlight follows the operating-mode state even with an active communication warning")
            check(comm_result["pill"]["text"] == "Bateria OK" and comm_result["pill"]["tone"] == "ok", "Halcyon Modern: pill remains based on test result, not connection warning")

            # Battery mode with unavailable runtime reading still highlights because mode is battery and clock stays honest.
            states = {
                **base_states,
                "sensor.powerwalker_ups_mode": {"state": "battery", "attributes": {}},
                "sensor.powerwalker_ups_battery_runtime": {"state": "unavailable", "attributes": {"unit_of_measurement": "s"}},
            }
            battery_unavailable_runtime = measure(theme, states=states, width=390)
            check(battery_unavailable_runtime["runtime"]["attr"] == "true" and battery_unavailable_runtime["runtime"]["state"] == "unavailable" and battery_unavailable_runtime["runtime"]["backgroundColor"] == battery_unavailable_runtime["expectedActive"]["backgroundColor"], "Halcyon Modern: mode battery highlights even when runtime value itself is unavailable")
            check(battery_unavailable_runtime["runtime"]["backgroundImage"] == battery_unavailable_runtime["expectedActive"]["backgroundImage"], "Halcyon Modern: unavailable runtime still restores active gradient in battery mode")

            # Battery health pill keeps the more-info behaviour previously provided by the tile.
            info = page.evaluate(r'''async () => {
              const card = document.getElementById("card");
              const pill = card.shadowRoot.querySelector(".pw-battery-health");
              let detail = null;
              card.addEventListener("hass-more-info", (event) => { detail = event.detail; }, { once: true });
              pill.click();
              await new Promise((resolve) => setTimeout(resolve, 0));
              return detail;
            }''')
            check(bool(info) and info.get("entityId") == "sensor.powerwalker_ups_battery_test_result", "battery health pill opens more-info for the existing test result entity")

            # Load extremes: 0% and 100% readings must not collide with the enlarged gauge.
            for theme in THEMES:
                for width in WIDTHS:
                    for load_value in (0, 100):
                        label = f"{theme} / {width}px / load {load_value}%"
                        states = {**base_states, "sensor.powerwalker_ups_output_load_r": {"state": str(load_value), "attributes": {"unit_of_measurement": "%"}}}
                        result = measure(theme, states=states, width=width, wait_ms=80)
                        load = result["load"]
                        check(not load["headGaugeOverlap"] and not load["readingGaugeOverlap"] and not load["readingTextOverflow"], f"{label}: reading and label do not collide with the gauge")
                        check(abs(load["gaugeCenterOffsetY"]) <= 0.5 and load["gaugeTopMargin"] >= 16 and load["gaugeBottomMargin"] >= 16 and abs(load["gaugeRightGap"]) <= 0.5, f"{label}: gauge stays centred, right-aligned and away from edges")
                        check(load["gaugeInsideContent"] and not load["overflow"], f"{label}: gauge and reading fit inside the tile")
                        check(load["readingGaugeGap"] >= load["columnGap"] - 0.1 and load["activeTicks"] == str(round(load_value / 100 * 24)), f"{label}: gauge column gap and tick state stay correct ({load['readingGaugeGap']}px, {load['activeTicks']} ticks)")
                        check(load["readingText"].replace(" ", "") == f"{load_value}%", f"{label}: load value remains honest")

            # SOC variations: different fill levels, same all-100 wave and centring.
            for theme in THEMES:
                for soc in (0, 50, 100):
                    label = f"{theme} / 390px / SOC {soc}%"
                    states = {**base_states, "sensor.powerwalker_ups_battery_level": {"state": str(soc), "attributes": {"unit_of_measurement": "%"}}}
                    result = measure(theme, states=states, width=390, sample_wave=soc == 50)
                    battery = result["battery"]
                    check(battery["filledCount"] == soc and battery["meterFillCount"] == str(soc), f"{label}: active square count equals SOC")
                    check(all(item["name"] == "pw-battery-wave" for item in battery["wave"]), f"{label}: all 100 squares animate regardless of SOC")
                    check(abs(battery["topGap"] - battery["bottomGap"]) <= 0.5, f"{label}: value remains centred at every SOC")
                    check(battery["readingText"].replace(" ", "") == f"{soc}%", f"{label}: reading remains honest")
                    check(not battery["overflow"] and not result["layout"]["cardOverflow"] and not result["layout"]["rootOverflow"], f"{label}: SOC layout does not overflow")
                    if soc == 0:
                        check(all(item["backgroundColor"] == battery["expectedOff"] for item in battery["wave"]), f"{label}: 0% shows only resting squares")
                    if soc == 100:
                        check(all(item["backgroundColor"] == battery["expectedTint"] for item in battery["wave"]), f"{label}: 100% shows only filled squares")
                    if result["waveSample"]:
                        sample = result["waveSample"]
                        check(sample["variationMin"] >= 0.12 and sample["beforeCount"] == sample["afterCount"] == 50 and sample["mutations"] == 0, f"{label}: wave remains active-only, DOM-stable and covers every square")
                        check([item["peakIndex"] for item in sample["direction"]] == [0, 10, 19], f"{label}: wave still travels left → right at 50%")
                        check(all(abs(sample["rowMatrix"][row][row] - 1.08) <= 0.002 for row in range(5)), f"{label}: all five rows participate at 50%")
                        check(sample["rectLiftMin"] >= 1.4 and all(value >= 1.4 for value in sample["rectRowLifts"]), f"{label}: all rows physically lift at 50% SOC")
                        check([item["peakIndices"] for item in sample["rectDirection"]] == [[0], [10], [19]], f"{label}: vertical peak still travels left → right at 50%")

            # English label and custom configuration compatibility.
            english = measure("Halcyon Modern", width=390, language="en")
            check(english["pill"]["text"] == "Battery OK", "English locale shows Battery OK")
            hidden_test = measure("Halcyon Modern", width=390, config={"type": "custom:powerwalker-ups-card", "tile_display_modes": {"battery_test_result": "always_hide"}})
            check(not hidden_test["pill"]["visible"], "tile_display_modes.battery_test_result = always_hide still hides the status pill")
            check(hidden_test["details"]["reserveSlot"] == "false" and abs(hidden_test["details"]["positiveRect"]["width"] - hidden_test["details"]["gridRect"]["width"]) <= 0.6, "always_hide does not reserve a slot, so the battery voltage tile fills the grid as before")
            hidden_section = measure("Halcyon Modern", width=390, config={"type": "custom:powerwalker-ups-card", "sections": {"battery": False}})
            check(not hidden_section["pill"]["visible"], "sections.battery = false still hides the battery-test status pill")
            legacy_hidden = measure("Halcyon Modern", width=390, config={"type": "custom:powerwalker-ups-card", "tiles": {"battery_test_result": False}})
            check(not legacy_hidden["pill"]["visible"], "legacy tiles.battery_test_result = false migrates and hides the status pill")
            check(legacy_hidden["details"]["reserveSlot"] == "false", "legacy hidden battery test does not reserve a grid slot")
            forced_missing_states = {key: value for key, value in base_states.items() if key != "sensor.powerwalker_ups_battery_test_result"}
            forced = measure("Halcyon Modern", states=forced_missing_states, width=390, config={"type": "custom:powerwalker-ups-card", "tile_display_modes": {"battery_test_result": "always_show"}})
            check(forced["pill"]["visible"] and forced["pill"]["text"] == "Bateria: brak danych" and forced["pill"]["tone"] == "neutral" and "OK" not in forced["pill"]["text"], "always_show with missing test entity stays visible but neutral and honest")

            # prefers-reduced-motion: wave off, original static colours preserved.
            page.emulate_media(reduced_motion="reduce")
            for theme in THEMES:
                label = f"{theme} / 390px / prefers-reduced-motion"
                result = measure(theme, width=390, wait_ms=60)
                battery = result["battery"]
                check(all(item["name"] == "none" and item["filter"] == "none" and item["transform"] == "none" for item in battery["wave"]), f"{label}: wave animation, brightness filter and vertical transform are disabled")
                check(battery["filledCount"] == 87 and battery["meterFillCount"] == "87", f"{label}: static SOC remains readable")
                first_filled = battery["wave"][0]["backgroundColor"]
                first_off = battery["wave"][87]["backgroundColor"]
                check(first_filled == battery["expectedTint"] and first_off == battery["expectedOff"], f"{label}: static base colours are preserved")
                check(result["pill"]["text"] == "Bateria OK", f"{label}: statuses remain visible without motion")
                tops_before = page.evaluate("() => [...document.getElementById('card').shadowRoot.querySelectorAll('.pw-battery-segment')].map((el) => el.getBoundingClientRect().top)")
                page.wait_for_timeout(180)
                tops_after = page.evaluate("() => [...document.getElementById('card').shadowRoot.querySelectorAll('.pw-battery-segment')].map((el) => el.getBoundingClientRect().top)")
                check(len(tops_before) == 100 and tops_before == tops_after and all(abs(a - b) <= 0.001 for a, b in zip(tops_before, tops_after)), f"{label}: all 100 squares stay at identical Y positions over time")
            page.emulate_media(reduced_motion="no-preference")

            check(not page_errors, f"page errors: {page_errors}")
            check(not console_errors, f"console errors: {console_errors}")
        finally:
            browser.close()

    if failures:
        print(f"FAIL PowerWalker UPS Card visual browser checks: {passed} passed, {len(failures)} failed")
        for failure in failures[:30]:
            print(" -", failure)
        return 1
    print(f"OK PowerWalker UPS Card visual browser checks: {passed} assertions passed, 0 failed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
