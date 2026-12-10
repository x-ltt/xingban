import { shallowRef } from 'vue';

/** A parent can explicitly pass the chat draft to the local observation editor. */
export const petObservationDraft = shallowRef<{ note: string } | null>(null);
