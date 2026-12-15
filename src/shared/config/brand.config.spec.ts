import { describe, expect, it } from 'vitest';

import { APP_BRAND } from './brand.config';

describe('frontend brand', () => {
  it('uses the Central Academy identity', () => {
    expect(APP_BRAND.name).toBe('中央補習班');
    expect(APP_BRAND.subtitle).toBe('內部管理系統');
  });
});
