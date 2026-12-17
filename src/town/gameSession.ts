import { inject, provide, reactive, type InjectionKey } from 'vue';
import { useDemo } from '../stores/demo';
import { emptyTown, type TownState } from '../data/town';

function newSession() {
  const town = reactive(emptyTown());
  const prefs = reactive({
    reduceMotion: document.documentElement.classList.contains('reduce-motion'),
    volume: 0.5,
    sound: false,
  });
  return {
    prefs,
    town,
    setPref(_key: 'sound', value: boolean) {
      prefs.sound = value;
    },
    saveTown(patch: Partial<TownState>) {
      Object.assign(town, patch);
      return true;
    },
  };
}
const key: InjectionKey<ReturnType<typeof newSession>> = Symbol('island');
export function provideIsland() {
  const session = newSession();
  provide(key, session);
  return session;
}

// The family island owns only a temporary play session, never a Pinia demo account.
export function useGameSession() {
  const session = inject(key, null);
  return { familyGame: !!session, store: session ?? useDemo() };
}
