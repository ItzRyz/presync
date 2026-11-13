import { ThemeToggle } from '@/components/theme-toggle';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col justify-between bg-background ambient-canvas">
            <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 md:px-6">
                <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-xl bg-linear-to-tr from-primary to-primary/80 text-primary-foreground font-bold shadow-md shadow-primary/20">
                        P
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="font-heading text-base font-bold tracking-tight text-foreground">
                            Presync ISC
                        </span>
                        <span className="hidden text-xs text-muted-foreground sm:inline">
                            Sistem Absensi & Buku Besar Kas
                        </span>
                    </div>
                </div>
                <ThemeToggle />
            </header>

            <main className="flex flex-1 items-center justify-center px-4 py-6">
                {children}
            </main>

            <footer className="mx-auto w-full max-w-5xl px-4 py-4 text-center text-xs text-muted-foreground md:px-6">
                Informatics Study Club (Web Development, UI/UX, Machine Learning)
            </footer>
        </div>
    );
}
