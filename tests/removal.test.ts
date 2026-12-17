import { expect, it } from 'vitest';
import { newCard } from '../src/family/cards';
import { emptyFamily } from '../src/family/model';
import { useRemoval } from '../src/family/useRemoval';

it('确认前不改资料，确认后仅删除选中系列的全部版本', () => {
  const family = emptyFamily();
  const original = newCard('change');
  const revision = { ...original, id: 'second-version' };
  const unrelated = newCard('change');
  family.cards.push(original, revision, unrelated);
  const { deleteCard, removeChoice } = useRemoval();
  deleteCard(revision);
  expect(family.cards).toHaveLength(3);
  expect(family.deleted).toEqual([]);
  removeChoice.value!.change(family);
  expect(family.cards).toEqual([unrelated]);
  expect(family.deleted).toEqual([original.id, revision.id]);
});
