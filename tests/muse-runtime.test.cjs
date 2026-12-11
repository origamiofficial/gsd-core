'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { convertClaudeCommandToMuseSkill, MUSE_UNSUPPORTED_SKILLS } =
  require('../gsd-core/bin/lib/runtime-artifact-conversion.cjs');

const descriptor = JSON.parse(fs.readFileSync(
  path.join(__dirname, '..', 'capabilities', 'muse', 'capability.json'), 'utf8'));

test('muse descriptor is tier 2 with no hook surface and depth 2 dispatch', () => {
  assert.equal(descriptor.id, 'muse');
  assert.equal(descriptor.runtime.supportTier, 2);
  assert.equal(descriptor.runtime.hooksSurface, 'none');
  assert.equal(descriptor.runtime.hostIntegration.dispatch.maxDepth, 2);
  assert.equal(descriptor.runtime.hostIntegration.dispatch.namedDispatch, false);
  assert.match(descriptor.description, /guardrails that hard-block on Claude Code do not run on Muse/);
  const layout = descriptor.runtime.artifactLayout.global[0];
  assert.equal(layout.destSubpath, 'custom-skills');
  assert.equal(layout.home, 'workspace');
  assert.equal(layout.converter, 'convertClaudeCommandToMuseSkill');
});

test('muse converter carries the dispatch contract and rewrites AskUserQuestion', () => {
  const src = '---\nname: gsd-plan-phase\ndescription: Plan a phase\n---\nUse AskUserQuestion to confirm. Args: $ARGUMENTS\n';
  const out = convertClaudeCommandToMuseSkill(src, 'gsd-plan-phase');
  assert.match(out, /name: gsd-plan-phase/);
  assert.match(out, /subagent\.spawn/);
  assert.match(out, /max depth of 2/);
  assert.doesNotMatch(out.split('to confirm')[0].split('**Muse includes.**')[1] || '', /Use AskUserQuestion/);
  assert.match(out, /plain-text numbered question/);
});

test('unsupported muse skills become stop-and-tell stubs', () => {
  assert.deepEqual(Object.keys(MUSE_UNSUPPORTED_SKILLS).sort(), [
    'gsd-mempalace-capture', 'gsd-mempalace-recall', 'gsd-review',
    'gsd-surface', 'gsd-ultraplan-phase', 'gsd-update',
  ]);
  for (const name of Object.keys(MUSE_UNSUPPORTED_SKILLS)) {
    const out = convertClaudeCommandToMuseSkill(
      `---\nname: ${name}\ndescription: x\n---\nRun the workflow.\n`, name);
    assert.match(out, /Unsupported on Muse/);
    assert.doesNotMatch(out, /Run the workflow/);
  }
  assert.deepEqual(
    descriptor.runtime.hostBehaviors.unsupportedFeatures.slice().sort(),
    Object.keys(MUSE_UNSUPPORTED_SKILLS).sort());
});
