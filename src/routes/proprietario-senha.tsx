import {createFileRoute} from '@tanstack/react-router';
import {PasswordForm} from '@/components/password-form';
export const Route=createFileRoute('/proprietario-senha')({component:()=> <PasswordForm returnTo="/proprietario"/>});
