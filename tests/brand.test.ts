import { expect, it } from 'vitest';
import { basicPetReply } from '../src/lib/petDialog';

it('点点能识别新旧名称，站内问题使用同一条本机回答', () => {
  for (const query of ['有什么功能', '有哪些活动', '设置']) {
    const current = basicPetReply('童屿同行' + query);
    expect(current, query).not.toBeNull();
    expect(basicPetReply('星伴' + query)).toEqual(current);
    expect(JSON.stringify(current)).not.toContain('星伴');
  }
});
