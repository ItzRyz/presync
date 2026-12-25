'use client';

import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function PasswordLink({ link }: { link: string }) {
    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(link);
            toast.success('Link disalin.');
        } catch {
            toast.error('Tidak bisa menyalin otomatis. Pilih teks link lalu salin manual.');
        }
    }

    return (
        <div className="grid gap-1.5">
            <Label htmlFor="password-link">Link untuk membuat password</Label>
            <div className="flex gap-2">
                <Input
                    id="password-link"
                    readOnly
                    value={link}
                    onFocus={(e) => e.target.select()}
                    className="font-mono text-xs"
                />
                <Button type="button" variant="outline" onClick={handleCopy}>
                    <Copy className="size-3.5" aria-hidden="true" />
                    Salin
                </Button>
            </div>
            <p className="text-xs text-muted-foreground">
                Kirim hanya ke pemilik akun. Siapa pun yang memegang link ini bisa membuat password akun tersebut.
            </p>
        </div>
    );
}
