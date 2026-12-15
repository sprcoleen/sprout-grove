import { describe, it, expect } from 'vitest'
import { resolveMode } from './mode.js'

describe('resolveMode', () => {
  describe('production — VITE_V2_DEFAULT unset', () => {
    const prod = { v2Default: '', dev: false }

    it('serves v1 for a bare URL', () => {
      expect(resolveMode('', prod)).toBe('v1')
      expect(resolveMode('?', prod)).toBe('v1')
    })

    it('serves v1 for unrelated query strings', () => {
      expect(resolveMode('?project=42', prod)).toBe('v1')
      expect(resolveMode('?view=garden', prod)).toBe('v1')
    })

    it('ignores v values other than 2', () => {
      expect(resolveMode('?v=1', prod)).toBe('v1')
      expect(resolveMode('?v=3', prod)).toBe('v1')
      expect(resolveMode('?v=two', prod)).toBe('v1')
    })

    it('serves the prototype at ?v=2', () => {
      expect(resolveMode('?v=2', prod)).toBe('prototype')
    })

    it('serves live at ?v=2&live=1', () => {
      expect(resolveMode('?v=2&live=1', prod)).toBe('live')
    })

    it('never serves the dry run outside development', () => {
      expect(resolveMode('?v=2&live=dry', prod)).toBe('prototype')
    })

    it('does not treat live=1 alone as v2', () => {
      expect(resolveMode('?live=1', prod)).toBe('v1')
    })
  })

  describe('preview — VITE_V2_DEFAULT=live', () => {
    const preview = { v2Default: 'live', dev: false }

    it('serves live for a bare URL, which is what the Vercel login returns to', () => {
      expect(resolveMode('', preview)).toBe('live')
      expect(resolveMode('?', preview)).toBe('live')
    })

    it('still honours the explicit live URL', () => {
      expect(resolveMode('?v=2&live=1', preview)).toBe('live')
    })

    it('lets ?v=1 fall back to v1 for comparison', () => {
      expect(resolveMode('?v=1', preview)).toBe('v1')
      expect(resolveMode('?v=1&live=1', preview)).toBe('v1')
    })

    it('lets ?live=0 reach the prototype', () => {
      expect(resolveMode('?live=0', preview)).toBe('prototype')
      expect(resolveMode('?v=2&live=0', preview)).toBe('prototype')
    })

    it('keeps query strings that survive the redirect', () => {
      expect(resolveMode('?app=GRV-0001', preview)).toBe('live')
    })
  })

  describe('preview — VITE_V2_DEFAULT=prototype', () => {
    const preview = { v2Default: 'prototype', dev: false }

    it('serves the prototype for a bare URL', () => {
      expect(resolveMode('', preview)).toBe('prototype')
    })

    it('still reaches live when asked', () => {
      expect(resolveMode('?live=1', preview)).toBe('live')
    })
  })

  describe('development', () => {
    it('allows the dry run only with dev true', () => {
      expect(resolveMode('?v=2&live=dry', { v2Default: '', dev: true })).toBe('dry')
      expect(resolveMode('?v=2&live=dry', { v2Default: '', dev: false })).toBe('prototype')
    })

    it('allows the dry run to override a live default', () => {
      expect(resolveMode('?live=dry', { v2Default: 'live', dev: true })).toBe('dry')
    })
  })

  it('defaults to v1 when given no options at all', () => {
    expect(resolveMode('')).toBe('v1')
    expect(resolveMode('?v=2')).toBe('prototype')
  })
})
