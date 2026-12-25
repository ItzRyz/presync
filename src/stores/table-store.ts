import { create } from 'zustand';

type Value = string | number;

const useTableStore = create<Record<string, Value>>()(() => ({}));

/**
 * Seperti useState, tetapi pencarian, filter, dan nomor halaman tabel tetap ada saat pindah halaman.
 * Kunci harus unik, misalnya `users.search`.
 */
export function useTableState<T extends Value>(key: string, initial: T) {
    const value = useTableStore((state) => (state[key] as T | undefined) ?? initial);
    const setValue = (next: T | ((previous: T) => T)) =>
        useTableStore.setState((state) => {
            const previous = (state[key] as T | undefined) ?? initial;
            return { [key]: typeof next === 'function' ? next(previous) : next };
        });
    return [value, setValue] as const;
}
