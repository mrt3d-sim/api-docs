import { describe, expect, it } from 'vitest';
import { containsPath } from '../e2e/paths.ts';

describe('containsPath', () => {
  it('does not match a path that is only a prefix of a longer one', () => {
    expect(containsPath('GET /api/v1/stations/{station_id}/facilities', '/api/v1/stations')).toBe(false);
    expect(containsPath('/api/v1/control/incidents/{id}', '/api/v1/control/incidents')).toBe(false);
  });
  it('matches the whole path', () => {
    expect(containsPath('GET /api/v1/stations\nnext', '/api/v1/stations')).toBe(true);
    expect(containsPath('/api/v1/stations', '/api/v1/stations')).toBe(true);
    expect(containsPath('GET /api/v1/stations/{station_id}/facilities', '/api/v1/stations/{station_id}/facilities')).toBe(true);
  });
});
