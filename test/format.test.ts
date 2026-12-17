import { describe, expect, it } from 'vitest';
import { exampleLabel, stripCodes, withoutRepeats } from '../src/contracts/format.ts';
import { loadContracts } from '../src/contracts/load.ts';
import { listMessages, operationFlow } from '../src/contracts/model.ts';

describe('withoutRepeats', () => {
  it('drops a clause that another sentence already says and keeps the rest', () => {
    const schema = 'Arrays are upserts by id. Client rules: drop any old delta; on a gap, resync.';
    expect(withoutRepeats('Published every tick. Arrays are upserts; drop any old delta.', [schema])).toBe('Published every tick.');
    expect(withoutRepeats('Always first; published every 5 s.', ['Always first.'])).toBe('Published every 5 s.');
    expect(withoutRepeats('Resume the clock.', ['Pause the clock.', 'Resume the run.'])).toBe('Resume the clock.');
  });

  it('leaves the text of other messages as it is', () => {
    const text = '`incident_id` is set on `inject_incident`; `seq` is the first delta.';
    expect(withoutRepeats(text, ['', 'Simulator accepted the command.'])).toBe(text);
  });
});

describe('labels', () => {
  it('gives a lone unnamed example no label', () => {
    expect(exampleLabel({ name: 'default' })).toBe('');
    expect(exampleLabel({ name: 'default', summary: 'Run at 10x' })).toBe('default — Run at 10x');
    expect(exampleLabel({ name: 'esc' })).toBe('esc');
  });

  it('names the api or the simulator as the sender of every message', () => {
    const { asyncapi, openapi } = stripCodes(loadContracts());
    for (const m of listMessages(asyncapi, openapi))
      for (const o of m.operations) expect(operationFlow(asyncapi, o)).toMatch(/^(api|simulator) (sends|replies) to \w+/);
  });
});
