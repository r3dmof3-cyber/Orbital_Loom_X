"""Optional integration checks. Run python tools/build.py first. Needs Playwright and Chrome."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_page(browser, mode, width, height, url):
    phone = mode == 'phone'
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=phone)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.set_default_timeout(90000)
    page.goto(f'{url}?echo=mars&date=2026-12-27&lang={int(phone)}')
    page.wait_for_selector('#echo[open]')
    assert page.evaluate('document.querySelector("#echo").scrollWidth <= document.querySelector("#echo").clientWidth')
    assert page.evaluate('!!window.OLX_DESKTOP') == (mode == 'desktop')
    page.fill('#echo input[type=date]', '2024-02-29')
    assert page.locator('#echo input[type=range]').get_attribute('max') == '365'
    for planet in [0, 1, 3, 4, 5, 6, 7]:
        page.select_option('#echo select', str(planet))
        assert page.locator('#echo strong').first.inner_text() != '00:00:00'
    page.click('#echo .waveTab')
    assert page.locator('#echo .distance').inner_text().startswith('440 Hz')
    page.click('#echo .send')
    page.wait_for_selector('#echo.listening')
    page.click('#echo .send')
    assert not page.locator('#echo.listening').count()
    page.click('#echo .ends button')
    page.click('#echo .echoTab')
    page.click('#echo .cues')
    page.click('#echo .send')
    page.evaluate("document.querySelector('#echo i').getAnimations()[0].finish()")
    page.wait_for_function("document.querySelector('#echo .send').textContent.match(/Reply received|وصل الرد/)")
    page.click('#echo .ends button')
    page.click('#echo .send')
    page.keyboard.press('Escape')
    page.wait_for_selector('#echo', state='hidden')
    page.click('#echoLaunch')
    page.click('#echo .dismiss')
    if mode == 'web':
        page.click('#tools button[aria-haspopup=menu]')
        page.locator('#snd button').nth(2).click()
        page.wait_for_function('OLX_WEB.audio.score && __olx.sim.mixLevel > 0')
        assert page.locator('#snd canvas').is_visible()
        page.locator('#snd button').nth(3).click()
        page.keyboard.press('Escape')
        page.keyboard.press('g')
        page.wait_for_selector('.gal.on')
        page.keyboard.press('Escape')
        page.evaluate("OLX_PLAYER.open('vortexmyth')")
        page.wait_for_function('OLX_PLAYER.state.ready')
        page.evaluate('OLX_PLAYER.close()')
    assert page.evaluate('__olx.gl.getError()') == 0
    assert not errors, errors
    page.close()
    print(mode, 'passed')


if __name__ == '__main__':
    with TemporaryDirectory() as td, sync_playwright() as p, ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler) as server:
        with ZipFile(Path('release/Orbital_Loom_X_Galactic_Voyage.zip')) as archive:
            assert archive.testzip() is None
            archive.extractall(td)
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
        browser = p.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        try:
            check_page(browser, 'phone', 390, 844, url)
            check_page(browser, 'desktop', 1024, 768, Path(td, 'index.html').as_uri())
            check_page(browser, 'web', 1366, 810, url)
        finally:
            browser.close()
            server.shutdown()
