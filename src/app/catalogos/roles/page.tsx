'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { createClient } from '@/lib/supabase/client';
import type { Role, Permission } from '@/lib/types';
import { PlusCircle, Pencil, Shield } from 'lucide-react';
import AddRoleForm from '@/components/add-role-form';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/header';
import ProtectedRoute from '@/components/protected-route';

export default function RolesCatalogPage() {
    return (
        <ProtectedRoute requiredPermission="entities.manage">
            <RolesCatalogPageContent />
        </ProtectedRoute>
    );
}

function RolesCatalogPageContent() {
    const [roles, setRoles] = useState<Role[]>([]);
    const [permissions, setPermissions] = useState<Permission[]>([]);
    const [rolePermissions, setRolePermissions] = useState<Record<string, string[]>>({});
    const [isAddRoleDialogOpen, setAddRoleDialogOpen] = useState(false);
    const [isEditRoleDialogOpen, setEditRoleDialogOpen] = useState(false);
    const [roleToEdit, setRoleToEdit] = useState<Role | null>(null);
    const supabase = createClient();
    const { toast } = useToast();

    const fetchRoles = async () => {
        const { data, error } = await supabase
            .from('roles')
            .select('*')
            .order('name');

        if (data) {
            setRoles(data as Role[]);
        } else if (error) {
            console.error("Error fetching roles:", error.message);
        }
    };

    const fetchPermissions = async () => {
        const { data, error } = await supabase
            .from('permissions')
            .select('*')
            .order('resource, action');

        if (data) {
            setPermissions(data as Permission[]);
        } else if (error) {
            console.error("Error fetching permissions:", error.message);
        }
    };

    const fetchRolePermissions = async () => {
        const { data, error } = await supabase
            .from('role_permissions')
            .select('role_id, permission_id');

        if (data) {
            // Agrupar permisos por rol
            const grouped: Record<string, string[]> = {};
            data.forEach((rp: any) => {
                if (!grouped[rp.role_id]) {
                    grouped[rp.role_id] = [];
                }
                grouped[rp.role_id].push(rp.permission_id);
            });
            setRolePermissions(grouped);
        } else if (error) {
            console.error("Error fetching role permissions:", error.message);
        }
    };

    useEffect(() => {
        const init = async () => {
            await fetchRoles();
            await fetchPermissions();
            await fetchRolePermissions();
        };
        init();

        const channel = supabase.channel('realtime roles')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'roles' }, () => {
                fetchRoles();
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'role_permissions' }, () => {
                fetchRolePermissions();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [supabase]);

    const handleRoleSaved = () => {
        fetchRoles();
        fetchRolePermissions();
        setAddRoleDialogOpen(false);
        setEditRoleDialogOpen(false);
        setRoleToEdit(null);
    }

    const handleEditClick = (role: Role) => {
        setRoleToEdit(role);
        setEditRoleDialogOpen(true);
    }

    const getPermissionCount = (roleId: string): number => {
        return rolePermissions[roleId]?.length || 0;
    };

    const getPermissionsList = (roleId: string): string[] => {
        const permissionIds = rolePermissions[roleId] || [];
        return permissions
            .filter(p => permissionIds.includes(p.id))
            .map(p => p.name);
    };

    return (
        <div className="flex min-h-screen w-full flex-col">
            <Header />
            <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>Catálogo de Roles</CardTitle>
                            <CardDescription>
                                Gestiona los roles del sistema y sus permisos
                            </CardDescription>
                        </div>
                        <Dialog open={isAddRoleDialogOpen} onOpenChange={setAddRoleDialogOpen}>
                            <DialogTrigger asChild>
                                <Button>
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                    Nuevo Rol
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                    <DialogTitle>Crear Nuevo Rol</DialogTitle>
                                </DialogHeader>
                                <AddRoleForm
                                    onRoleSaved={handleRoleSaved}
                                    permissions={permissions}
                                />
                            </DialogContent>
                        </Dialog>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Rol</TableHead>
                                    <TableHead>Descripción</TableHead>
                                    <TableHead>Permisos</TableHead>
                                    <TableHead>Estado</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {roles.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center text-muted-foreground">
                                            No hay roles registrados
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    roles.map((role) => {
                                        const permissionCount = getPermissionCount(role.id);
                                        const permissionsList = getPermissionsList(role.id);

                                        return (
                                            <TableRow key={role.id}>
                                                <TableCell className="font-medium">
                                                    <div className="flex items-center gap-2">
                                                        <Shield className="h-4 w-4 text-primary" />
                                                        {role.name}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="max-w-md">
                                                    {role.description || '-'}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="secondary">
                                                            {permissionCount} permisos
                                                        </Badge>
                                                        {permissionCount > 0 && (
                                                            <div className="text-xs text-muted-foreground">
                                                                {permissionsList.slice(0, 3).join(', ')}
                                                                {permissionCount > 3 && ` +${permissionCount - 3} más`}
                                                            </div>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant={role.active ? 'default' : 'outline'}>
                                                        {role.active ? 'Activo' : 'Inactivo'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleEditClick(role)}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* Dialog de edición */}
                <Dialog open={isEditRoleDialogOpen} onOpenChange={setEditRoleDialogOpen}>
                    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Editar Rol: {roleToEdit?.name}</DialogTitle>
                        </DialogHeader>
                        <AddRoleForm
                            onRoleSaved={handleRoleSaved}
                            roleToEdit={roleToEdit}
                            permissions={permissions}
                            currentPermissions={roleToEdit ? rolePermissions[roleToEdit.id] || [] : []}
                        />
                    </DialogContent>
                </Dialog>
            </main>
        </div>
    );
}
