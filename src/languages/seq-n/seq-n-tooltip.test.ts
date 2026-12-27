import { indentService, LRLanguage } from '@codemirror/language';
import { linter } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { EditorView, hoverTooltip, ViewPlugin } from '@codemirror/view';
import { parse } from '@nasa-jpl/plandev-ampcs';
import { readFileSync } from 'fs';
import { describe, expect, it, vi } from 'vitest';
import type { PhoenixResources } from '../../interfaces/phoenix.js';
import { getSeqnLRLanguage } from './seq-n.js';
import { seqnTooltip } from './seq-n-tooltip.js';
import { SeqNCommandInfoMapper } from './seq-n-tree-utils.js';

const commandDictionary = parse(readFileSync('tests/dictionary/command_banananation.xml', 'utf-8'));

function setup(doc: string) {
  const createTooltip: PhoenixResources['createTooltip'] = (lines, pos, end) => ({ lines, pos, end, create: vi.fn() });
  const register = vi.fn(hoverTooltip);
  const resources = {
    createTooltip,
    EditorView,
    hoverTooltip: register,
    indentService,
    linter,
    LRLanguage,
    ViewPlugin,
  };
  const state = EditorState.create({ doc, extensions: [getSeqnLRLanguage(resources)] });
  const context = { commandDictionary, channelDictionary: null, parameterDictionaries: [], librarySequences: [] };
  seqnTooltip(commandDictionary, resources, context, new SeqNCommandInfoMapper());
  const [[source]] = register.mock.calls;
  return (pos: number, side: -1 | 1) => source({ state } as EditorView, pos, side);
}

describe('seqnTooltip', () => {
  const echo = 'C ECHO "hello world"';
  const bundles = 'C PACKAGE_BANANA 2 ["first bundle" 5 "hello world" 10]';

  it.each([
    [echo, '"hello world"', 'Name: echo_string'],
    [echo, 'ECHO', 'ECHO(echo_string: var_string)'],
    [bundles, '2', 'Name: lot_number'],
    [bundles, '"first bundle"', 'Name: bundle_name'],
    [bundles, '"hello world"', 'Name: bundle_name'],
    [bundles, '10', 'Name: number_of_bananas'],
  ])('shows the tooltip in %s only over %s', (doc, value, line) => {
    const hover = setup(doc);
    const from = doc.indexOf(value);
    const to = from + value.length;
    const expected = { lines: expect.arrayContaining([line]), pos: from, end: to };

    for (let pos = from; pos < to; ++pos) {
      expect(hover(pos, 1)).toMatchObject(expected);
      expect(hover(pos + 1, -1)).toMatchObject(expected);
    }

    expect(hover(from, -1)).toBeNull();
    expect(hover(to, 1)).toBeNull();
  });
});
