import { redirect } from 'next/navigation';
import { isEmailEnabled } from '@/lib/email';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';

export default function ForgotPasswordPage() {
    if (!isEmailEnabled()) redirect('/login');
    return <ForgotPasswordForm />;
}
