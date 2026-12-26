import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scriptSrc = fs.readFileSync(path.join(root, "script.js"), "utf8");

// --- Static safety guarantees -------------------------------------------------

test("script assigns no innerHTML (no untrusted-data injection vector)", () => {
    // Only flag actual `.innerHTML = ...` assignments, not mentions in comments.
    assert.ok(
        !/\.innerHTML\s*=/.test(scriptSrc),
        "innerHTML assignment should be removed"
    );
});

// --- Helpers -----------------------------------------------------------------

function boot() {
    const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
    const { window } = dom;
    window.eval(scriptSrc);
    window.document.dispatchEvent(new window.Event("DOMContentLoaded"));
    return dom;
}

function typeAndSend(window, text) {
    const input = window.document.getElementById("message-input");
    input.value = text;
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    input.dispatchEvent(
        new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })
    );
}

async function waitFor(fn, timeout = 12000, interval = 50) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        if (fn()) return true;
        await new Promise((r) => setTimeout(r, interval));
    }
    return false;
}

// --- Behavioural tests -------------------------------------------------------

test("sending a message appends a user message with a delete button", () => {
    const dom = boot();
    const { window } = dom;
    typeAndSend(window, "hello");
    const msgs = window.document.querySelectorAll(".user-message");
    assert.equal(msgs.length, 1);
    assert.equal(msgs[0].querySelector(".meta").textContent, "You");
    assert.ok(msgs[0].querySelector(".delete-button"), "delete button should exist");
});

test("user input is rendered as text, not HTML (XSS-safe)", async () => {
    const dom = boot();
    const { window } = dom;
    const payload = "<img src=x onerror=alert(1)>";
    typeAndSend(window, payload);
    const content = window.document.querySelector(".user-message .content");
    const done = await waitFor(() => content.textContent.length === payload.length);
    assert.ok(done, "typing should finish");
    assert.equal(content.querySelector("img"), null, "no injected element");
    assert.equal(content.textContent, payload);
});

test("deleting mid-reply releases the lock so you can send again", async () => {
    const dom = boot();
    const { window } = dom;
    typeAndSend(window, "bye");
    const userMsg = window.document.querySelector(".user-message");
    userMsg
        .querySelector(".delete-button")
        .dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
    assert.equal(window.document.querySelectorAll(".user-message").length, 0);
    // The app is no longer "responding" -> a new message can be sent.
    const released = await waitFor(
        () => !window.document.querySelector(".app").classList.contains("is-responding")
    );
    assert.ok(released, "input lock should be released after delete");
    typeAndSend(window, "again");
    const sent = await waitFor(
        () => window.document.querySelectorAll(".user-message").length === 1
    );
    assert.ok(sent, "should be able to send again after delete");
});

test("footer year is set to the current year", () => {
    const dom = boot();
    const { window } = dom;
    assert.equal(
        window.document.getElementById("year").textContent,
        String(new Date().getFullYear())
    );
});

test("PukiGPT replies and the input can be used again afterwards", async () => {
    const dom = boot();
    const { window } = dom;
    typeAndSend(window, "hi");
    const appeared = await waitFor(() => window.document.querySelector(".ai-message"));
    assert.ok(appeared, "an ai-message should appear");
    const replied = await waitFor(() => {
        const ai = window.document.querySelector(".ai-message .content");
        return ai && /Puki/.test(ai.textContent);
    });
    assert.ok(replied, "ai response should contain 'Puki'");
    // Wait until the reply has fully finished (lock released).
    const finished = await waitFor(
        () => !window.document.querySelector(".app").classList.contains("is-responding")
    );
    assert.ok(finished, "input lock should be released after the reply");
    // And we can send a follow-up message.
    typeAndSend(window, "thanks");
    const second = await waitFor(
        () => window.document.querySelectorAll(".user-message").length === 2
    );
    assert.ok(second, "should be able to send again after the reply");
});
