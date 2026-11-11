'use client';

import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';

const MODES = [
    { value: 'light', label: 'Tema Terang', icon: Sun },
    { value: 'dark', label: 'Tema Gelap', icon: Moon },
    { value: 'system', label: 'Ikuti Sistem', icon: Monitor },
] as const;

export function ThemeToggle({ className }: { className?: string }) {
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const activeTheme = mounted ? (theme ?? 'system') : 'system';

    return (
        <div
            role="group"
            aria-label="Pengaturan tema tampilan"
            className={cn(
                'inline-flex items-center gap-0.5 rounded-lg border border-border bg-muted/60 p-0.5',
                className
            )}
        >
            {MODES.map(({ value, label, icon: Icon }) => {
                const isActive = activeTheme === value;
                return (
                    <button
                        key={value}
                        type="button"
                        onClick={() => setTheme(value)}
                        aria-label={label}
                        aria-pressed={isActive}
                        title={label}
                        className={cn(
                            'inline-flex size-7 items-center justify-center rounded-md text-xs transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                            isActive
                                ? 'bg-card text-primary shadow-2xs font-medium'
                                : 'text-muted-foreground hover:text-foreground'
                        )}
                    >
                        <Icon className="size-3.5" aria-hidden="true" />
                    </button>
                );
            })}
        </div>
    );
}
