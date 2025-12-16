'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function DebugInvitePage() {
    const searchParams = useSearchParams();
    const [info, setInfo] = useState<any>({});
    const [logs, setLogs] = useState<string[]>([]);

    const addLog = (message: string) => {
        setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
    };

    useEffect(() => {
        const supabase = createClient();

        const debugInfo: any = {
            currentUrl: window.location.href,
            pathname: window.location.pathname,
            hash: window.location.hash,
            search: window.location.search,
            queryParams: {},
            hashParams: {},
        };

        // Parsear query params
        searchParams.forEach((value, key) => {
            debugInfo.queryParams[key] = value;
        });

        // Parsear hash params
        if (window.location.hash) {
            const hashParts = window.location.hash.substring(1).split('&');
            hashParts.forEach(part => {
                const [key, value] = part.split('=');
                if (key) {
                    debugInfo.hashParams[key] = value ? value.substring(0, 50) + '...' : '';
                }
            });
        }

        addLog('URL parseada');
        setInfo(debugInfo);

        // Verificar sesión inicial
        addLog('Verificando sesión inicial...');
        supabase.auth.getSession().then(({ data: { session }, error }) => {
            if (error) {
                addLog(`❌ Error obteniendo sesión: ${error.message}`);
            } else if (session) {
                addLog(`✅ Sesión encontrada: ${session.user.email}`);
                setInfo((prev: any) => ({
                    ...prev,
                    session: {
                        email: session.user.email,
                        id: session.user.id,
                        created_at: session.user.created_at,
                    }
                }));
            } else {
                addLog('⚠️ No hay sesión inicial');
            }
        });

        // Escuchar eventos de auth
        addLog('Configurando listener de auth...');
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            addLog(`📡 Auth event: ${event}`);
            if (session) {
                addLog(`   User: ${session.user.email}`);
                setInfo((prev: any) => ({
                    ...prev,
                    lastEvent: event,
                    session: {
                        email: session.user.email,
                        id: session.user.id,
                        created_at: session.user.created_at,
                    }
                }));
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [searchParams]);

    return (
        <div className="container mx-auto p-4">
            <Card>
                <CardHeader>
                    <CardTitle>Debug - Invitación</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div>
                            <h3 className="font-bold mb-2">URL Actual:</h3>
                            <pre className="bg-gray-100 p-2 rounded text-xs overflow-auto">
                                {info.currentUrl}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-bold mb-2">Hash (#):</h3>
                            <pre className="bg-gray-100 p-2 rounded text-xs">
                                {info.hash || 'No hay hash'}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-bold mb-2">Query Params (?):</h3>
                            <pre className="bg-gray-100 p-2 rounded text-xs">
                                {JSON.stringify(info.queryParams, null, 2)}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-bold mb-2">Hash Params (tokens truncados):</h3>
                            <pre className="bg-gray-100 p-2 rounded text-xs">
                                {JSON.stringify(info.hashParams, null, 2)}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-bold mb-2">Sesión:</h3>
                            <pre className="bg-gray-100 p-2 rounded text-xs">
                                {info.session ? JSON.stringify(info.session, null, 2) : 'No hay sesión'}
                            </pre>
                        </div>

                        <div>
                            <h3 className="font-bold mb-2">Logs:</h3>
                            <div className="bg-gray-100 p-2 rounded text-xs space-y-1 max-h-60 overflow-auto">
                                {logs.map((log, i) => (
                                    <div key={i}>{log}</div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-yellow-100 border border-yellow-400 p-4 rounded">
                            <h3 className="font-bold mb-2">¿Qué Revisar?</h3>
                            <ul className="list-disc list-inside text-sm space-y-1">
                                <li>El Hash debe contener: <code>access_token</code>, <code>refresh_token</code>, <code>type=invite</code></li>
                                <li>Los logs deben mostrar: <code>Auth event: SIGNED_IN</code></li>
                                <li>La sesión debe mostrar tu email</li>
                            </ul>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
