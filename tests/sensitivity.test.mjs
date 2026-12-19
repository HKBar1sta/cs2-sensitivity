import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  averageDpi, commonDpiNear, degreesTurned, measuredDpi, numberWithin, runsRepeat, sensitivityText, spread,
  spreadPercentText,
} from "../sensitivity.js";

test("800 counts over one inch is 800 DPI, in any direction", () => {
  assert.equal(measuredDpi(800, 0, 2.54), 800);
  assert.equal(measuredDpi(-480, 640, 2.54), 800);
});

test("the sensitivity is the target divided by the DPI", () => {
  assert.equal(sensitivityText(800, 400), "2.00");
  assert.equal(sensitivityText(800, 800), "1.00");
  assert.equal(sensitivityText(800, 1600), "0.50");
  assert.equal(sensitivityText(800, 3200), "0.250");
});

test("three bank cards at 800 eDPI turn the player about 178 degrees", () => {
  assert.equal(Math.round(degreesTurned(800, 25.7)), 178);
});

test("a common setting is named only when the measurement is close", () => {
  assert.equal(commonDpiNear(815), 800);
  assert.equal(commonDpiNear(1600), 1600);
  assert.equal(commonDpiNear(900), null);
});

test("runs are averaged and compared", () => {
  assert.equal(averageDpi([780, 800, 820]), 800);
  assert.equal(spread([780, 800, 820]), 0.05);
  assert.equal(spread([800]), 0);
});

test("a field accepts its limits and nothing outside them", () => {
  assert.equal(numberWithin("5", 5, 100), 5);
  assert.equal(numberWithin("100", 5, 100), 100);
  assert.equal(numberWithin("4.9", 5, 100), null);
  assert.equal(numberWithin("101", 5, 100), null);
  assert.equal(numberWithin("", 0, 100), null);
  assert.equal(numberWithin("abc", 5, 100), null);
});

test("runs repeat up to a spread of 3% and not beyond", () => {
  assert.equal(runsRepeat([985, 1000, 1015]), true);
  assert.equal(runsRepeat([1000, 1000, 1030.4]), false);
});

test("the spread shown never claims closer runs than measured", () => {
  assert.equal(spreadPercentText([800, 800, 800]), "0.0%");
  assert.equal(spreadPercentText([1000, 1000, 1030]), "3.0%");
  assert.equal(spreadPercentText([985, 1000, 1015]), "3.0%");
  assert.equal(spreadPercentText([780, 800, 820]), "5.0%");
});

test("runs exactly 3% apart repeat, despite float noise", () => {
  const dpis = [2167, 2200, 2233].map((counts) => measuredDpi(counts, 0, 25.4));
  assert.equal(runsRepeat(dpis), true);
  assert.equal(spreadPercentText(dpis), "3.0%");
});

test("runs that pass by the tolerance never read above 3.0%", () => {
  const dpis = [[21867, 0], [22200, 0], [22533, 1]].map(([x, y]) => measuredDpi(x, y, 25.4));
  assert.equal(runsRepeat(dpis), true); // a spread of 0.0300000009895397
  assert.equal(spreadPercentText(dpis), "3.0%");
});

test("a spread just over 3% fails and never reads 3.0%", () => {
  assert.equal(spreadPercentText([1000, 1000, 1030.4]), "3.1%");
  assert.equal(spreadPercentText([1000, 1000, 1030.31]), "3.1%");
});

test("without JavaScript, Start, the drawing, the fields and the steps stay hidden", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const style = readFileSync(new URL("../style.css", import.meta.url), "utf8");
  assert.match(page, /<button id="start"[^>]* hidden>/);
  assert.match(style, /@media \(scripting: none\) \{ \.drawing, \.fields, \.steps \{ display: none; \} \}/);
});
