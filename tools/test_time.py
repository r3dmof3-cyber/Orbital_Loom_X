"""Time machine smoke checks. Run python tools/build.py first. Needs Playwright and Chrome."""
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
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('console', lambda msg: errors.append(msg.text)
            if msg.type == 'error' or 'WebGL: INVALID_' in msg.text else None)
    page.goto(f'{url}?skyfrom=mars&target=earth&date=2026-12-27&lang={int(phone)}')
    scope = page.locator('#timeScope[open]')
    scope.wait_for()
    assert page.evaluate('!!window.OLX_DESKTOP') == (mode == 'desktop')
    assert scope.evaluate('dialog => dialog.scrollWidth <= dialog.clientWidth + 1')
    observer, target = page.locator('#timeObserver'), page.locator('#timeTarget')
    date = page.locator('#timeDate')
    assert (observer.input_value(), target.input_value()) == ('3', '2')
    assert date.input_value() == '2026-12-27'
    page.click('#timeSwap')
    assert (observer.input_value(), target.input_value()) == ('2', '3')
    observer.select_option('3')
    assert target.input_value() and target.input_value() != '3'
    target.select_option('8')
    assert target.input_value() == '8'
    for i in range(8):
        observer.select_option(str(i))
        assert observer.input_value() == str(i)
        assert target.input_value() and target.input_value() != str(i)
    observer.select_option('3')
    target.select_option('2')
    assert date.get_attribute('min') == '1800-01-02'
    assert date.get_attribute('max') == '2049-12-31'
    for value in ('1800-01-02', '2049-12-31', '2024-02-29'):
        date.fill(value)
        date.blur()
        assert date.input_value() == value and date.evaluate('el => el.validity.valid')

    lens = page.locator('#timeLens')
    initial = lens.get_attribute('aria-pressed')
    assert initial in ('true', 'false')
    lens.click()
    assert lens.get_attribute('aria-pressed') == ('false' if initial == 'true' else 'true')
    lens.click()
    assert lens.get_attribute('aria-pressed') == initial

    assert page.input_value('#timeRate').startswith('0.041')
    page.select_option('#timeRate', '1')
    page.click('#timePlay')
    page.wait_for_selector('#timePlay[aria-pressed=true]')
    # Wait for the simulation clock. Shader compilation on software GPUs can stall the first frame.
    page.wait_for_function("document.querySelector('#timeDate').value > '2024-02-29'")
    page.click('#timePlay')
    page.wait_for_selector('#timePlay[aria-pressed=false]')
    assert page.evaluate('__olx.gl.getError()') == 0

    # The drawn spin is capped at high rates and the note says so.
    target.select_option('4')
    page.select_option('#timeRate', '12')
    page.click('#timePlay')
    page.wait_for_function("/slowed|مبطّأ/.test(document.querySelector('#timeNote').textContent)")
    page.click('#timePlay')
    page.wait_for_function("!/slowed|مبطّأ/.test(document.querySelector('#timeNote').textContent)")

    # A copied link restores the viewpoint, the target and the minute.
    page.evaluate('''() => { window.copied = '';
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async s => { window.copied = s; } } }); }''')
    page.click('#timeNow')
    clock = page.inner_text('#timeClock')[:5]
    day = date.input_value()
    page.click('#timeLink')
    page.wait_for_function('window.copied')
    link = page.evaluate('window.copied')
    assert f'skyfrom=mars&target=jupiter&date={day}&time={clock}' in link, link
    assert link.startswith('https://r3dmof3-cyber.github.io/Orbital_Loom_X/?' if mode == 'desktop' else url), link
    again = browser.new_page()
    again.goto(url + '?' + link.split('?')[1])
    again.wait_for_selector('#timeScope[open]')
    assert again.inner_text('#timeClock')[:5] == clock and again.input_value('#timeDate') == day
    assert (again.input_value('#timeObserver'), again.input_value('#timeTarget')) == ('3', '4')
    again.close()
    target.select_option('2')

    page.click('#timeClose')
    scope.wait_for(state='hidden')
    page.keyboard.press('t')
    scope.wait_for()
    page.keyboard.press('Escape')
    scope.wait_for(state='hidden')
    page.click('#timeLaunch')
    scope.wait_for()
    page.click('#timeClose')
    scope.wait_for(state='hidden')
    page.wait_for_function('window.__olx && !__olx.gl.isContextLost()')
    page.click('#echoLaunch')
    page.select_option('#echo select','5')
    page.click('#echo .timeTab')
    scope.wait_for()
    assert observer.input_value() == '5' and target.input_value() == '2'
    page.mouse.move(width/2,height/2)
    page.mouse.down()
    page.mouse.move(width/2+60,height/2+16,steps=3)
    page.mouse.up()
    assert lens.get_attribute('aria-pressed') == 'false'
    page.click('#timeClose')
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
