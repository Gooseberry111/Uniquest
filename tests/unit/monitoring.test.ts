import { describe, expect, it, vi } from 'vitest'
import {
  createReporter,
  describeError,
  isStaleBuildError,
  reportError,
  type ErrorReport,
} from '@/lib/monitoring'

describe('describing an error', () => {
  it('keeps the type, message and stack, and only the path of the page', () => {
    const error = new TypeError('x is   undefined')
    expect(describeError(error, '/compare?ids=a,b#top')).toEqual({
      message: 'TypeError: x is undefined',
      stack: error.stack,
      path: '/compare',
    })
  })

  it('reads strings and error-like objects, and trims long ones', () => {
    expect(describeError('Broke', '/')?.message).toBe('Broke')
    expect(describeError({ message: 'From a library' }, '/')?.message).toBe('From a library')
    expect(describeError('A'.repeat(900), '/')?.message).toHaveLength(500)
    expect(describeError(42, '/')).toBeNull()
    expect(describeError(null, '/')).toBeNull()
  })

  it('leaves out browser noise and lost connections', () => {
    for (const noise of [
      'ResizeObserver loop completed with undelivered notifications.',
      'Script error.',
      'TypeError: Failed to fetch',
      'AbortError: The user aborted a request.',
      '   ',
    ])
      expect(describeError(noise, '/')).toBeNull()
    const fromExtension = new Error('Boom')
    fromExtension.stack = 'Error: Boom\n    at chrome-extension://abc/inject.js:1:1'
    expect(describeError(fromExtension, '/')).toBeNull()
  })
})

describe('the reporter', () => {
  const setup = (enabled = true) => {
    const sent: ErrorReport[] = []
    const send = vi.fn(async (r: ErrorReport) => void sent.push(r))
    return { sent, send, report: createReporter(send, enabled) }
  }

  it('sends each fault once per page load', () => {
    const { sent, report } = setup()
    const error = new Error('Once')
    report(error, '/a')
    report(error, '/b')
    report(new Error('Another'), '/a')
    expect(sent.map((r) => r.message)).toEqual(['Once', 'Another'])
  })

  it('stops after ten reports, so a loop cannot flood the database', () => {
    const { sent, report } = setup()
    for (let i = 0; i < 25; i++) report(new Error(`Error ${i}`), '/')
    expect(sent).toHaveLength(10)
  })

  it('sends nothing when switched off, and never throws when sending fails', async () => {
    const off = setup(false)
    off.report(new Error('Quiet'), '/')
    expect(off.send).not.toHaveBeenCalled()

    const failing = createReporter(() => Promise.reject(new Error('offline')), true)
    expect(() => failing(new Error('Still fine'), '/')).not.toThrow()
    await Promise.resolve()
  })

  it('is switched off outside the live site', () => {
    expect(() => reportError(new Error('In a test'))).not.toThrow()
  })
})

it('recognises files missing after a new release', () => {
  expect(
    isStaleBuildError(
      new TypeError('Failed to fetch dynamically imported module: https://x/assets/a-1.js'),
    ),
  ).toBe(true)
  expect(isStaleBuildError(new TypeError('Importing a module script failed.'))).toBe(true)
  expect(isStaleBuildError(new Error('x is undefined'))).toBe(false)
})
