const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');

function weatherPage() {
    const html = readFileSync('weather_index.html', 'utf8');
    const elements = {};
    for (const [, id] of html.matchAll(/id="([^"]+)"/g)) {
        elements[id] = {
            style: {},
            addEventListener(event, listener) { this[event] = listener; },
            appendChild() {}
        };
    }
    const document = {
        getElementById: id => elements[id],
        createElement: () => ({}),
        addEventListener(event, listener) {
            if (event === 'DOMContentLoaded') listener();
        }
    };
    let observation;
    const fetch = async () => ({ json: async () => observation });
    vm.runInNewContext(readFileSync('weather.js', 'utf8'), { document, fetch });

    return async (dt, timezone) => {
        observation = { name: 'Test', main: { temp: 273.15 }, weather: [{ icon: '01d' }], dt, timezone };
        elements['city-input'].value = observation.name;
        elements['search-button'].click({ preventDefault() {} });
        await new Promise(setImmediate);
        assert.equal(elements.temperature.textContent, 'Temperature: 32.00°F');
        return elements.weekday?.textContent;
    };
}

test('a city east of UTC can already be on Monday', async () => {
    const search = weatherPage();
    assert.equal(await search(Date.parse('2024-01-07T23:00Z') / 1000, 7200), 'Monday');
});

test('a city west of UTC can still be on Sunday', async () => {
    const search = weatherPage();
    assert.equal(await search(Date.parse('2024-01-08T01:00Z') / 1000, -18000), 'Sunday');
});

test('zero seconds and a zero offset are valid', async () => {
    assert.equal(await weatherPage()(0, 0), 'Thursday');
});

test('a new result without time information clears the previous weekday', async () => {
    const search = weatherPage();
    await search(0, 0);
    assert.equal(await search(0, undefined), '');
    assert.equal(await search(null, 3600), '');
});
