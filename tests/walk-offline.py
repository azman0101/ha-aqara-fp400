"""Audit the exact published HTML and synthetic files from disk with no network."""

from pathlib import Path
from playwright.sync_api import sync_playwright

KIT = Path(__file__).resolve().parents[1] / "docs" / "walk-map"


def review(browser, width):
    page = browser.new_page(offline=True, locale="en-US", viewport={"width": width, "height": 900})
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda req: errors.append(req.url) if not req.url.startswith("file:") else None)
    page.goto((KIT / "viewer.html").as_uri())
    picker = page.locator("input[type=file]")
    picker.set_input_files(KIT / "synthetic-l.json")
    page.locator(".proposal").wait_for()
    for margin, expected in [(25, 140), (0, 95), (50, 145)]:
        button = page.locator(f'[data-margin="{margin}"]')
        if margin == 25:
            assert button.is_disabled()
        else:
            button.click()
        assert page.locator('.proposal [aria-pressed=true]').count() == expected
    picker.set_input_files(KIT / "synthetic-tie.json")
    page.locator('[aria-pressed=mixed]').first.wait_for()
    page.locator('[data-margin="0"]').click()
    assert page.locator('[aria-pressed=mixed]').count() == 20
    cell = page.locator('[data-cell="38"]')
    assert cell.get_attribute("aria-pressed") == "mixed"
    cell.click()
    assert cell.get_attribute("aria-pressed") == "true"
    cell.click()
    assert cell.get_attribute("aria-pressed") == "false"
    assert page.locator('[aria-pressed=mixed]').count() == 19
    picker.set_input_files(KIT / "synthetic-open.json")
    page.get_by_text("Back to the start").wait_for()
    assert page.locator(".proposal").count() == 0
    picker.set_input_files(KIT / "synthetic-gap.json")
    page.get_by_text("Link 1/1").wait_for()
    assert page.locator(".proposal").count() == 0
    svg = page.locator(".preview > svg")
    rect = svg.bounding_box()
    corner = dict(x=rect["width"]*13/16, y=rect["height"]*8/20)
    svg.click(position=corner)
    page.get_by_text("Undo last step").click()
    svg.click(position=corner)
    page.get_by_text("Confirm link").click()
    page.locator('[data-margin="0"]').click()
    assert page.locator('.proposal [aria-pressed=true]').count() == 95
    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_text("Leave manual draft").click()
    page.get_by_text("Fill blind spots on lap 1").wait_for()
    assert page.locator(".proposal").count() == 0
    assert not errors, errors
    page.close()
    print(f"Offline review passed at {width}px")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (390, 1100):
            review(browser, width)
        browser.close()
