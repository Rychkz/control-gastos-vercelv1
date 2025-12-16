'use client';
import Link from 'next/link';
import {
    CircleUser,
    Menu,
    Package2,
    PlusCircle,
    LayoutDashboard,
    Briefcase,
    DollarSign,
    ChevronDown,
    Building,
    Tag,
    Users,
    Shield,
} from 'lucide-react';

import {Button} from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {Sheet, SheetContent, SheetTrigger} from '@/components/ui/sheet';
import {createClient} from '@/lib/supabase/client';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import type {User} from '@supabase/supabase-js';
import {usePermissions} from '@/hooks/use-permissions';

export default function Header() {
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);
    const supabase = createClient();
    const permissions = usePermissions();

    useEffect(() => {
        const fetchUser = async () => {
            const {data: {user}} = await supabase.auth.getUser();
            setUser(user);
        };
        fetchUser();
    }, [supabase]);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.push('/login');
    };

    return (
        <header className="sticky top-0 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6 z-50">
            <nav
                className="hidden flex-col gap-6 text-lg font-medium md:flex md:flex-row md:items-center md:gap-5 md:text-sm lg:gap-6">
                <Link
                    href="/"
                    className="flex items-center gap-2 text-lg font-semibold md:text-base"
                >
                    <Package2 className="h-6 w-6 text-primary"/>
                    <span className="sr-only">GastoControl</span>
                </Link>
                <Link
                    href="/"
                    className="text-foreground font-bold transition-colors hover:text-foreground"
                >
                    GastoControl
                </Link>
                {permissions.canViewDashboard && (
                    <Link href="/" className="text-muted-foreground transition-colors hover:text-foreground">
                        Dashboard
                    </Link>
                )}
                {permissions.canViewTotals && (
                    <Link href="/my-expenses" className="text-muted-foreground transition-colors hover:text-foreground">
                        Mis Gastos
                    </Link>
                )}
                {permissions.canRegisterIncomes && (
                    <Link href="/my-incomes" className="text-muted-foreground transition-colors hover:text-foreground">
                        Mis Ingresos
                    </Link>
                )}
                {(permissions.canManageEntities || permissions.canManageCategories || permissions.isAdmin) && (
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            className="flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground">
                            Catálogos
                            <ChevronDown className="h-4 w-4"/>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                            {permissions.canManageEntities && (
                                <>
                                    <DropdownMenuItem asChild>
                                        <Link href="/catalogos/entidades" className="cursor-pointer">
                                            <Building className="mr-2 h-4 w-4"/>
                                            Entidades
                                        </Link>
                                    </DropdownMenuItem>
                                </>
                            )}
                            {permissions.canManageCategories && (
                                <DropdownMenuItem asChild>
                                    <Link href="/catalogos/categorias" className="cursor-pointer">
                                        <Tag className="mr-2 h-4 w-4"/>
                                        Categorías
                                    </Link>
                                </DropdownMenuItem>
                            )}
                            {permissions.isAdmin && (
                                <>
                                    <DropdownMenuItem asChild>
                                        <Link href="/catalogos/usuarios" className="cursor-pointer">
                                            <Users className="mr-2 h-4 w-4"/>
                                            Usuarios
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link href="/catalogos/roles" className="cursor-pointer">
                                            <Shield className="mr-2 h-4 w-4"/>
                                            Roles
                                        </Link>
                                    </DropdownMenuItem>
                                </>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </nav>
            <Sheet>
                <SheetTrigger asChild>
                    <Button
                        variant="outline"
                        size="icon"
                        className="shrink-0 md:hidden"
                    >
                        <Menu className="h-5 w-5"/>
                        <span className="sr-only">Toggle navigation menu</span>
                    </Button>
                </SheetTrigger>
                <SheetContent side="left">
                    <nav className="grid gap-6 text-lg font-medium">
                        <Link
                            href="/"
                            className="flex items-center gap-2 text-lg font-semibold"
                        >
                            <Package2 className="h-6 w-6 text-primary"/>
                            <span className="sr-only">GastoControl</span>
                        </Link>
                        {permissions.canViewDashboard && (
                            <Link href="/"
                                  className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                                <LayoutDashboard className="h-5 w-5"/>
                                Dashboard
                            </Link>
                        )}
                        {permissions.canViewTotals && (
                            <Link href="/my-expenses"
                                  className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                                <Briefcase className="h-5 w-5"/>
                                Mis Gastos
                            </Link>
                        )}
                        {permissions.canRegisterIncomes && (
                            <Link href="/my-incomes"
                                  className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                                <DollarSign className="h-5 w-5"/>
                                Mis Ingresos
                            </Link>
                        )}
                        {permissions.canManageEntities && (
                            <>
                                <Link href="/catalogos/entidades"
                                      className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                                    <Building className="h-5 w-5"/>
                                    Catálogos - Entidades
                                </Link>
                                <Link href="/catalogos/usuarios"
                                      className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                                    <Users className="h-5 w-5"/>
                                    Catálogos - Usuarios
                                </Link>
                                <Link href="/catalogos/roles"
                                      className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                                    <Shield className="h-5 w-5"/>
                                    Catálogos - Roles
                                </Link>
                            </>
                        )}
                        {permissions.canManageCategories && (
                            <Link href="/catalogos/categorias"
                                  className="flex items-center gap-4 px-2.5 text-muted-foreground hover:text-foreground">
                                <Tag className="h-5 w-5"/>
                                Catálogos - Categorías
                            </Link>
                        )}
                    </nav>
                </SheetContent>
            </Sheet>
            <div className="flex w-full items-center gap-4 md:ml-auto md:gap-2 lg:gap-4">
                <div className="ml-auto flex-1 sm:flex-initial flex items-center gap-2">
                    {permissions.canRegisterIncomes && (
                        <Link href="/add-income">
                            <Button variant="outline" className="gap-1">
                                <DollarSign className="h-5 w-5"/>
                                <span className='hidden sm:inline'>Añadir Ingreso</span>
                            </Button>
                        </Link>
                    )}
                    {permissions.canRegisterExpenses && (
                        <Link href="/add-expense">
                            <Button className="gap-1">
                                <PlusCircle className="h-5 w-5"/>
                                <span className='hidden sm:inline'>Añadir Gasto</span>
                            </Button>
                        </Link>
                    )}
                </div>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="secondary" size="icon" className="rounded-full">
                            <CircleUser className="h-5 w-5"/>
                            <span className="sr-only">Toggle user menu</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>{user?.email || 'Mi cuenta'}</DropdownMenuLabel>
                        <DropdownMenuSeparator/>
                        <DropdownMenuItem asChild>
                            <Link href="/ajustes" className="cursor-pointer w-full">
                                Ajustes
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator/>
                        <DropdownMenuItem onClick={handleLogout}>Cerrar sesión</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </header>
    );
}
