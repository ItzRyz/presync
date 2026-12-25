import { LoginForm } from '@/components/auth/login-form';
import { isEmailEnabled } from '@/lib/email';

export default function LoginPage() {
    return <LoginForm canResetByEmail={isEmailEnabled()} />;
}
