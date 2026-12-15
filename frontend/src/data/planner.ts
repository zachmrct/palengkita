/**
 * Saved meals, the weekly plan and the shopping list, kept on the phone first.
 *
 * Every change is applied to the screen and stored right away, queued, and sent when the server can be
 * reached. Each change is safe to send twice. No React Native imports, so it can be tested in Node.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

export type ListItem = {
  ingredientId: number;
  checked: boolean;
  /** Meal slug → quantity in the ingredient's base unit. */
  sources: Record<string, number>;
};

export type Planner = {
  saved: string[];
  /** Keyed by `planKey(date, slot)`, value is a meal slug. */
  plan: Record<string, string>;
  list: ListItem[];
};

export type Op =
  | { type: 'save'; meal: string; on: boolean }
  | { type: 'plan'; date: string; slot: string; meal: string | null }
  | { type: 'add'; meal: string; items: { ingredientId: number; quantity: number }[] }
  | { type: 'check'; ingredientId: number; checked: boolean }
  | { type: 'remove'; ingredientId: number };

export const EMPTY: Planner = { saved: [], plan: {}, list: [] };

export const planKey = (date: string, slot: string) => `${date}|${slot}`;

export function apply(state: Planner, op: Op): Planner {
  switch (op.type) {
    case 'save': {
      const others = state.saved.filter((s) => s !== op.meal);
      return { ...state, saved: op.on ? [...others, op.meal] : others };
    }
    case 'plan': {
      const plan = { ...state.plan };
      if (op.meal) plan[planKey(op.date, op.slot)] = op.meal;
      else delete plan[planKey(op.date, op.slot)];
      return { ...state, plan };
    }
    case 'add': {
      const list = [...state.list];
      for (const { ingredientId, quantity } of op.items) {
        const at = list.findIndex((i) => i.ingredientId === ingredientId);
        const item = list[at];
        if (!item) list.push({ ingredientId, checked: false, sources: { [op.meal]: quantity } });
        else if (!(op.meal in item.sources))
          list[at] = { ...item, checked: false, sources: { ...item.sources, [op.meal]: quantity } };
      }
      return { ...state, list };
    }
    case 'check':
      return {
        ...state,
        list: state.list.map((i) => (i.ingredientId === op.ingredientId ? { ...i, checked: op.checked } : i)),
      };
    case 'remove':
      return { ...state, list: state.list.filter((i) => i.ingredientId !== op.ingredientId) };
  }
}

export type Remote = {
  /** `retry` keeps the change queued; `rejected` means the server will never accept it. */
  send: (op: Op) => Promise<'ok' | 'retry' | 'rejected'>;
  /** Null when the server can't be reached. */
  fetch: () => Promise<Planner | null>;
};

export type KeyValue = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<unknown>;
};

export type Snapshot = {
  data: Planner;
  /** Changes not yet on the server. */
  pending: number;
  /** The last attempt to reach the server failed. */
  offline: boolean;
};

export function createStore(key: string, storage: KeyValue, remote: Remote) {
  let base = EMPTY;
  let queue: Op[] = [];
  let offline = false;
  let snapshot: Snapshot = { data: EMPTY, pending: 0, offline: false };
  const listeners = new Set<() => void>();

  const publish = () => {
    snapshot = { data: queue.reduce(apply, base), pending: queue.length, offline };
    listeners.forEach((l) => l());
  };
  const persist = () => storage.setItem(key, JSON.stringify({ base, queue })).catch(() => {});

  const loaded = storage
    .getItem(key)
    .then((raw) => {
      if (!raw) return;
      const stored = JSON.parse(raw) as { base: Planner; queue: Op[] };
      base = stored.base;
      // Anything the user did while we were reading comes after what was already waiting.
      queue = [...stored.queue, ...queue];
    })
    .catch(() => {})
    .then(publish);

  async function run(pull: boolean) {
    await loaded;
    for (;;) {
      while (queue[0]) {
        const op = queue[0];
        const result = await remote.send(op).catch(() => 'retry' as const);
        if (result === 'retry') {
          offline = true;
          publish();
          return;
        }
        if (result === 'ok') base = apply(base, op);
        queue = queue.slice(1);
        offline = false;
        publish();
        await persist();
      }
      if (!pull) return;
      const fresh = await remote.fetch().catch(() => null);
      offline = !fresh;
      if (fresh) base = fresh;
      publish();
      if (fresh) await persist();
      // A change made during the fetch still has to be sent.
      if (!fresh || queue.length === 0) return;
      pull = false;
    }
  }

  // One sync at a time, so a fetch can never overwrite a change that is being sent.
  let chain: Promise<void> = Promise.resolve();
  const sync = (pull = true) => (chain = chain.then(() => run(pull)).catch(() => {}));

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    dispatch: (op: Op) => {
      queue = [...queue, op];
      publish();
      // Don't write before the stored queue has been read, or it would be overwritten.
      void loaded.then(persist);
      return sync(false);
    },
    sync,
  };
}

export function createRemote(client: SupabaseClient, userId: string): Remote {
  // Without a session for this user the server would refuse the write, so wait instead.
  const ready = async () => (await client.auth.getSession()).data.session?.user.id === userId;

  const request = (op: Op) => {
    switch (op.type) {
      case 'save':
        return op.on
          ? client.from('saved_meals').upsert({ user_id: userId, meal_slug: op.meal }, { ignoreDuplicates: true })
          : client.from('saved_meals').delete().eq('user_id', userId).eq('meal_slug', op.meal);
      case 'plan':
        return op.meal
          ? client.from('meal_plan').upsert({ user_id: userId, plan_date: op.date, slot: op.slot, meal_slug: op.meal })
          : client.from('meal_plan').delete().eq('user_id', userId).eq('plan_date', op.date).eq('slot', op.slot);
      case 'add':
        return client.rpc('add_meal_to_list', { p_slug: op.meal });
      case 'check':
        return client
          .from('list_items')
          .update({ checked: op.checked })
          .eq('user_id', userId)
          .eq('ingredient_id', op.ingredientId);
      case 'remove':
        return client.from('list_items').delete().eq('user_id', userId).eq('ingredient_id', op.ingredientId);
    }
  };

  return {
    send: async (op) => {
      if (!(await ready())) return 'retry';
      const { error } = await request(op);
      if (!error) return 'ok';
      // Bad data won't get better. Everything else might: no signal, server down, or a token that has
      // not been renewed yet (which shows up as "permission denied").
      return /^(22|23|P0)/.test(error.code ?? '') ? 'rejected' : 'retry';
    },
    fetch: async () => {
      if (!(await ready())) return null;
      const [saved, plan, list] = await Promise.all([
        client.from('saved_meals').select('meal_slug').eq('user_id', userId).order('created_at'),
        client.from('meal_plan').select('plan_date, slot, meal_slug').eq('user_id', userId),
        client
          .from('list_items')
          .select('ingredient_id, checked, list_item_sources(meal_slug, quantity)')
          .eq('user_id', userId)
          .order('created_at')
          .order('ingredient_id'),
      ]);
      if (saved.error || plan.error || list.error) return null;
      return {
        saved: saved.data.map((r) => r.meal_slug as string),
        plan: Object.fromEntries(plan.data.map((r) => [planKey(r.plan_date, r.slot), r.meal_slug as string])),
        list: list.data.map((r) => ({
          ingredientId: r.ingredient_id as number,
          checked: r.checked as boolean,
          sources: Object.fromEntries(
            (r.list_item_sources as { meal_slug: string; quantity: number }[]).map((s) => [
              s.meal_slug,
              Number(s.quantity),
            ]),
          ),
        })),
      };
    },
  };
}
