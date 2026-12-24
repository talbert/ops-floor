// The celebration pictures: only what the player of the platform can draw, small, short and always the same. And their route.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ANIMATION_NAMES, animationFile, animationOf } from '../../src/server/animations.js'

const { animation } = await import('../../src/server/animation-api.ts')

/** Every object in a value, with the objects around it. */
function* objects(value, above = []) {
    if (value === null || typeof value !== 'object') return
    if (!Array.isArray(value)) yield [value, above]
    for (const inner of Object.values(value)) yield* objects(inner, [value, ...above])
}
const FIELDS = {
    gr: ['it'], fl: ['c', 'o', 'r'], st: ['c', 'o', 'w', 'lc', 'lj'], rc: ['d', 'p', 's', 'r'], el: ['d', 'p', 's'], sh: ['ks'], tm: ['s', 'e', 'o', 'm'],
    sr: ['sy', 'd', 'pt', 'p', 'r', 'or', 'os', 'ir', 'is'], tr: ['o', 'r', 'p', 'a', 's'],
}

for (const name of ANIMATION_NAMES) {
    test(`${name}: small, short, once, and the same each time`, () => {
        const film = animationOf(name)
        const text = JSON.stringify(animationFile(name))
        assert.ok(text.length < 40000, `${text.length} bytes`)
        assert.match(text, /^[\x20-\x7e]*$/, 'plain letters, so that no encoding can break it')
        assert.doesNotMatch(text, /null|NaN|https?:|data:|"x":"/, 'no hole, no address, no expression')
        const seconds = (film.op - film.ip) / film.fr
        assert.ok(seconds >= 1.2 && seconds <= 2.2, `${seconds} s`)
        assert.deepEqual([film.v, film.w, film.h, film.assets, film.markers, film.ddd], ['5.5.7', 200, 200, [], [], 0])
        assert.equal(JSON.stringify(animationFile(name)), text)
        assert.notEqual(animationOf(name), animationOf(name))
    })

    test(`${name}: only shapes, with all their fields`, () => {
        const film = animationOf(name)
        film.layers.forEach((layer, i) => {
            assert.deepEqual([layer.ty, layer.ind, layer.ip, layer.op, layer.st], [4, i + 1, 0, film.op, 0], layer.nm)
            assert.deepEqual(Object.keys(layer.ks).sort(), ['a', 'o', 'p', 'r', 's'])
        })
        for (const [one, above] of objects(film.layers)) {
            if (typeof one.ty === 'string') {
                assert.ok(FIELDS[one.ty], `shape ${one.ty}`)
                for (const field of FIELDS[one.ty]) assert.ok(field in one, `${one.ty}.${field}`)
            }
            if (one.ty === 'gr') assert.equal(one.it.at(-1).ty, 'tr', 'a group ends with its place')
            if (one.ty === 'fl' || one.ty === 'st') assert.ok(one.c.k.length === 4 && one.c.k.every((part) => part >= 0 && part <= 1))
            // The player stops at a split position in a group, and shows nothing of that layer.
            if (one.ty === 'tr' || (above[0]?.ty === 4 && above[0].ks === one)) assert.ok(one.p.k, 'a position in one piece')
            if (one.a === 1) {
                const times = one.k.map((key) => key.t)
                assert.ok(times.length > 1 && times.every((t, i) => i === 0 || t > times[i - 1]), `key frames in order: ${times}`)
                assert.ok(times[0] >= -1 && times.at(-1) < film.op, `the last key frame is shown: ${times} of ${film.op}`)
                one.k.slice(0, -1).forEach((key) => assert.ok(key.o.x.length === key.i.y.length && key.s.length === one.k[0].s.length))
            }
        }
    })
}

test('a name that is not in the list gives nothing', () => {
    for (const name of ['', 'nope', 'GRADE', 'constructor', '__proto__', 'toString', '../grade', undefined, null]) assert.equal(animationOf(name), null)
})

function ask(name) {
    const seen = { headers: {}, written: '' }
    animation({ pathParams: { name } }, {
        setStatus: (status) => (seen.status = status), setBody: (body) => (seen.body = body), setContentType: (type) => (seen.type = type),
        setHeader: (key, value) => (seen.headers[key] = value), getStreamWriter: () => ({ writeString: (text) => (seen.written += text) }),
    })
    return seen
}

test('the route writes the plain file, and never setBody', () => {
    for (const name of ANIMATION_NAMES) {
        const seen = ask(name)
        assert.deepEqual([seen.status, seen.type, seen.body], [200, 'application/json', undefined])
        assert.equal(seen.headers['Cache-Control'], 'private, max-age=86400')
        assert.deepEqual(JSON.parse(seen.written), animationFile(name))
    }
})

test('the route refuses another name', () => {
    const seen = ask('constructor')
    assert.deepEqual([seen.status, seen.body.error.code, seen.written], [404, 'animation_not_found', ''])
})
