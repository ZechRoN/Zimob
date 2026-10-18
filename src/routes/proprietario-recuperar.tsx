import {createFileRoute} from '@tanstack/react-router';
import {PasswordForm} from '@/components/password-form';
export const Route=createFileRoute('/proprietario-recuperar')({component:()=> <PasswordForm recovery returnTo="/proprietario" resetPath="/proprietario-senha"/>});
