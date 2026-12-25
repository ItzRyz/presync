'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';

export interface SessionUser {
    fullName: string;
    email: string;
    barcodeId: string;
    batch: string;
    divisionName: string | null;
    roles: string[];
    allowedMenus: string[];
}

const UserStoreContext = createContext<StoreApi<SessionUser> | null>(null);

/** Store dibuat per permintaan, supaya data satu pengguna tidak terbawa ke pengguna lain di server. */
export function UserStoreProvider({
    user,
    children,
}: {
    user: SessionUser;
    children: React.ReactNode;
}) {
    const [store] = useState(() => createStore<SessionUser>()(() => user));
    useEffect(() => store.setState(user, true), [store, user]);
    return <UserStoreContext value={store}>{children}</UserStoreContext>;
}

/** Hanya untuk tampilan. Hak akses selalu diperiksa di server. */
export function useSessionUser(): SessionUser {
    const store = useContext(UserStoreContext);
    if (!store) throw new Error('useSessionUser harus berada di dalam UserStoreProvider.');
    return useStore(store);
}
