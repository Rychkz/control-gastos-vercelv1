'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2 } from 'lucide-react';

export default function AcceptInvitePage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const supabase = createClient();
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);
    const [checkingSession, setCheckingSession] = useState(true);
    const [userEmail, setUserEmail] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;
        let timeout: NodeJS.Timeout;

        const waitForSession = async () => {
            try {
                console.log('Processing session from hash...');
                console.log('Current hash:', window.location.hash);

                // Extraer tokens del hash
                const hashParams = new URLSearchParams(window.location.hash.substring(1));
                const accessToken = hashParams.get('access_token');
                const refreshToken = hashParams.get('refresh_token');
                const type = hashParams.get('type');

                console.log('Tokens found:', {
                    hasAccessToken: !!accessToken,
                    hasRefreshToken: !!refreshToken,
                    type
                });

                // Si hay tokens en el hash, establecer la sesión manualmente
                if (accessToken && refreshToken) {
                    console.log('Setting session manually...');

                    const { data, error } = await supabase.auth.setSession({
                        access_token: accessToken,
                        refresh_token: refreshToken,
                    });

                    if (error) {
                        console.error('Error setting session:', error);
                        if (mounted) {
                            setError(`Error al establecer la sesión: ${error.message}`);
                            setCheckingSession(false);
                        }
                        return;
                    }

                    if (data.session?.user) {
                        console.log('✅ Session established:', data.user.email);
                        if (mounted) {
                            setUserEmail(data.user.email || null);
                            setCheckingSession(false);
                        }
                        // Limpiar el hash de la URL
                        window.history.replaceState(null, '', window.location.pathname);
                        return;
                    }
                }

                // Si no hay tokens en el hash, verificar si ya hay sesión
                console.log('No tokens in hash, checking for existing session...');
                const { data: { session } } = await supabase.auth.getSession();

                if (session?.user) {
                    console.log('✅ Existing session found:', session.user.email);
                    if (mounted) {
                        setUserEmail(session.user.email || null);
                        setCheckingSession(false);
                    }
                } else {
                    console.log('❌ No session found');
                    if (mounted) {
                        setError('No se pudo establecer la sesión. Por favor haz clic nuevamente en el link del correo.');
                        setCheckingSession(false);
                    }
                }
            } catch (error: any) {
                console.error('Error processing session:', error);
                if (mounted) {
                    setError(`Error: ${error.message}`);
                    setCheckingSession(false);
                }
            }
        };

        waitForSession();

        return () => {
            mounted = false;
            if (timeout) clearTimeout(timeout);
        };
    }, [supabase]);

    const handleSetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        // Validaciones
        if (password.length < 6) {
            setError('La contraseña debe tener al menos 6 caracteres');
            return;
        }

        if (password !== confirmPassword) {
            setError('Las contraseñas no coinciden');
            return;
        }

        setLoading(true);

        try {
            console.log('Updating password...');

            // Actualizar la contraseña del usuario
            const { data: updateData, error: updateError } = await supabase.auth.updateUser({
                password: password
            });

            if (updateError) {
                console.error('Update error:', updateError);
                setError(updateError.message || 'Error al establecer la contraseña');
                setLoading(false);
                return;
            }

            console.log('✅ Password updated successfully for:', updateData.user?.email);

            setSuccess(true);

            // Esperar un momento para mostrar el mensaje de éxito, luego redirigir
            setTimeout(() => {
                console.log('Redirecting to dashboard...');
                window.location.href = '/';
            }, 1500);

        } catch (error: any) {
            console.error('Error setting password:', error);
            setError(error.message || 'Error al establecer la contraseña');
            setLoading(false);
        }
    };

    if (checkingSession) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
                <Card className="w-full max-w-md">
                    <CardContent className="flex flex-col items-center justify-center py-8">
                        <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
                        <p className="text-sm text-muted-foreground">Verificando invitación...</p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (success) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
                <Card className="w-full max-w-md">
                    <CardHeader>
                        <CardTitle className="text-2xl text-center">¡Bienvenido!</CardTitle>
                        <CardDescription className="text-center">
                            Tu contraseña ha sido establecida correctamente
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Alert>
                            <AlertDescription>
                                Redirigiendo al dashboard...
                            </AlertDescription>
                        </Alert>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <CardTitle className="text-2xl">Completa tu Registro</CardTitle>
                    <CardDescription>
                        {userEmail ? (
                            <>Estableciendo contraseña para <span className="font-semibold">{userEmail}</span></>
                        ) : (
                            'Establece una contraseña para tu cuenta'
                        )}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {error && !success && (
                        <Alert variant="destructive" className="mb-4">
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <form onSubmit={handleSetPassword} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="password">Contraseña</Label>
                            <Input
                                id="password"
                                type="password"
                                placeholder="Mínimo 6 caracteres"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                disabled={loading}
                                minLength={6}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="confirm-password">Confirmar Contraseña</Label>
                            <Input
                                id="confirm-password"
                                type="password"
                                placeholder="Confirma tu contraseña"
                                required
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                disabled={loading}
                                minLength={6}
                            />
                        </div>

                        <Button type="submit" className="w-full" disabled={loading}>
                            {loading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Estableciendo contraseña...
                                </>
                            ) : (
                                'Establecer Contraseña'
                            )}
                        </Button>
                    </form>

                    <div className="mt-4">
                        <Alert>
                            <AlertDescription className="text-xs">
                                <strong>Requisitos de contraseña:</strong>
                                <ul className="list-disc list-inside mt-1 space-y-1">
                                    <li>Mínimo 6 caracteres</li>
                                    <li>Se recomienda usar mayúsculas, minúsculas y números</li>
                                </ul>
                            </AlertDescription>
                        </Alert>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
