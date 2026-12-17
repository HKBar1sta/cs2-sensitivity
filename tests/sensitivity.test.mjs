import assert from "node:assert/strict";
import { test } from "node:test";
import {
  averageDpi, commonDpiNear, degreesTurned, measuredDpi, numberWithin, sensitivityText, spread,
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
