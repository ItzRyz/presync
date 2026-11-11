import { ThemeToggle } from '@/components/theme-toggle';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col justify-between bg-background">
            <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 md:px-6">
                <div className="flex items-baseline gap-2">
                    <span className="font-heading text-base font-semibold tracking-tight text-foreground">
                        Presync ISC
                    </span>
                    <span className="hidden text-xs text-muted-foreground sm:inline">
                        Sistem Absensi & Buku Besar Kas
                    </span>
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
