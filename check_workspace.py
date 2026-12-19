"""Run with a local or deployed Flow Review URL and Playwright Chromium."""

import csv
import os
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright


SAMPLE = Path(__file__).with_name("sample.csv")
URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8742/"


def check_workspace(page, mobile):
    page.goto(URL)
    loc = page.locator
    expect(loc("#try")).to_be_enabled(timeout=15000)
    expect(loc("#metrics")).to_be_hidden()
    expect(loc("#map")).to_contain_text("5 flows")
    loc("#back").click()
    expect(loc("#map-detail")).to_contain_text("Flow 10")
    loc("#forward").click()
    expect(loc("#map-detail")).to_contain_text("Flow 01")
    loc("#try").click()
    expect(loc("#source")).to_have_text("Synthetic sample")
    expect(loc("#summary strong")).to_have_text(["10", "5 50.00%", "5 50.00%"])
    expect(loc("#rows [data-id]")).to_have_count(10)
    loc('[data-id="7"] button').click()
    loc('[data-id="4"] button').click()
    expect(loc("#rows .selected")).to_have_count(1)
    detail = loc(".expanded" if mobile else "#inspector")
    expect(detail.locator("dd")).to_have_text(["0.113", "2", "2", "0", "0", "123"])
    expect(detail.locator(".badge")).to_have_text("Normal")
    loc("#filter").get_by_text("Normal", exact=True).click()
    expect(loc("#rows [data-id]")).to_have_count(5)
    with page.expect_download() as download:
        loc("#download").click()
    with download.value.path().open() as stream:
        exported = list(csv.DictReader(stream))
    assert [r["row"] for r in exported] == ["4", "5", "7", "8", "9"]
    assert all(r["prediction"] == "Normal" for r in exported)

    loc("#format summary").click()
    with page.expect_download() as download:
        loc("#format a").click()
    assert download.value.path().read_bytes() == SAMPLE.read_bytes()

    def upload(content):
        loc("#file").set_input_files({"name": "flows.csv", "mimeType": "text/csv", "buffer": content})

    for content, message in [
        (b"wrong\n1", "Missing column"),
        (SAMPLE.read_bytes().replace(b"0.003", b"-1"), "non-negative"),
        (b"\xff", "UTF-8"),
    ]:
        upload(content)
        expect(loc("#error")).to_contain_text(message)
        expect(loc("#output")).to_be_hidden()

    header, first, *_ = SAMPLE.read_bytes().splitlines()
    upload(header + b"\n" + (first + b"\n") * 21)
    expect(loc("#source")).to_have_text("Uploaded CSV · flows.csv")
    loc("#next").click()
    expect(loc("#page")).to_contain_text("Page 2 of 2")
    loc("#prev").click()
    loc("#filter").get_by_text("Normal", exact=True).click()
    expect(loc("#empty")).to_be_visible()
    expect(loc("#download")).to_be_disabled()
    loc("#sample").click()
    expect(loc("#rows [data-id]")).to_have_count(10)
    loc('nav [href="#overview"]').click()
    with page.expect_file_chooser() as chooser:
        loc("#overview [data-upload]").click()
    chooser.value.set_files(SAMPLE)
    expect(loc("#source")).to_have_text("Uploaded CSV · sample.csv")
    expect(loc("#rows .Suspicious")).to_have_count(5)
    for section in ["analyze", "performance", "about", "overview"]:
        loc(f'nav [href="#{section}"]').click()
        expect(loc("#" + section)).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if section == "performance":
            expect(loc("#metrics")).to_contain_text("99.63%")
            expect(loc("#matrix td")).to_have_text(["2,427", "150", "34", "24,938"])
            expect(loc("#balance")).to_contain_text("24,972")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("FLOW_BROWSER"))
        for width, height in [(1440, 1000), (390, 844)]:
            tab = browser.new_page(viewport={"width": width, "height": height})
            errors = []
            tab.on("pageerror", errors.append)
            check_workspace(tab, width < 900)
            assert not errors, errors
            print(f"{width} × {height} passed")
            tab.close()
        browser.close()
