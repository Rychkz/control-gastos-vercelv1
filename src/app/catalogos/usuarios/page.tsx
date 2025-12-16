'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { createClient } from '@/lib/supabase/client';
import type { User, Entity, EntityUser } from '@/lib/types';
import { Pencil, UserPlus, Building2, Settings, Trash2 } from 'lucide-react';
import InviteUserForm from '@/components/invite-user-form';
import ManageUserEntitiesForm from '@/components/manage-user-entities-form';
import { useToast } from '@/hooks/use-toast';
import Header from '@/components/header';
import { deleteUserAction } from '@/app/actions/delete-user';

interface UserWithEntities extends User {
    entity_assignments?: EntityUser[];
}

export default function UsersCatalogPage() {
    const [users, setUsers] = useState<UserWithEntities[]>([]);
    const [entities, setEntities] = useState<Entity[]>([]);
    const [roles, setRoles] = useState<{ id: string; name: string; description?: string }[]>([]);
    const [isInviteUserDialogOpen, setInviteUserDialogOpen] = useState(false);
    const [isManageEntitiesDialogOpen, setManageEntitiesDialogOpen] = useState(false);
    const [isEditRoleDialogOpen, setEditRoleDialogOpen] = useState(false);
    const [userToManage, setUserToManage] = useState<UserWithEntities | null>(null);
    const [userToEditRole, setUserToEditRole] = useState<UserWithEntities | null>(null);
    const [selectedRole, setSelectedRole] = useState<string>('');
    const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState<UserWithEntities | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const supabase = createClient();
    const { toast } = useToast();

    const fetchUsers = async () => {
        // Obtener profiles con roles
        const { data: profilesData, error: profilesError } = await supabase
            .from('profiles')
            .select(`
                id,
                email,
                role_id,
                roles (
                    name
                )
            `)
            .order('email');

        if (profilesError) {
            console.error("Error fetching profiles:", profilesError.message);
            return;
        }

        if (!profilesData) return;

        // Obtener entity_users para cada usuario
        const { data: entityUsersData } = await supabase
            .from('entity_users')
            .select(`
                *,
                entities (
                    id,
                    name
                )
            `);

        // Mapear usuarios con sus asignaciones de entidades
        const usersWithEntities: UserWithEntities[] = profilesData.map(profile => {
            const userEntityAssignments = entityUsersData?.filter(
                eu => eu.user_id === profile.id
            ) || [];

            return {
                id: profile.id,
                email: profile.email || undefined,
                role_id: profile.role_id,
                role_name: profile.roles?.name,
                entity_assignments: userEntityAssignments as EntityUser[],
            };
        });

        setUsers(usersWithEntities);
    };

    const fetchEntities = async () => {
        const { data, error } = await supabase.from('entities').select('*').order('name');
        if (data) {
            const mappedEntities = data.map(e => ({
                ...e,
                employeeCount: e.employee_count,
                totalExpenses: e.total_expenses
            }));
            setEntities(mappedEntities);
        } else if (error) {
            console.error("Error fetching entities:", error.message);
        }
    };

    const fetchRoles = async () => {
        const { data, error } = await supabase.from('roles').select('*').order('name');
        if (data) {
            setRoles(data);
        } else if (error) {
            console.error("Error fetching roles:", error.message);
        }
    };

    useEffect(() => {
        const init = async () => {
            await fetchRoles();
            await fetchEntities();
            await fetchUsers();
        };
        init();

        const channel = supabase.channel('realtime users')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
                fetchUsers();
            })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'entity_users' }, () => {
                fetchUsers();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [supabase]);

    const handleUserInvited = () => {
        fetchUsers();
        setInviteUserDialogOpen(false);
    }

    const handleManageEntitiesClick = (user: UserWithEntities) => {
        setUserToManage(user);
        setManageEntitiesDialogOpen(true);
    }

    const handleEntitiesUpdated = () => {
        fetchUsers();
        setManageEntitiesDialogOpen(false);
        setUserToManage(null);
    }

    const handleEditRoleClick = (user: UserWithEntities) => {
        setUserToEditRole(user);
        setSelectedRole(user.role_id);
        setEditRoleDialogOpen(true);
    }

    const handleRoleUpdate = async () => {
        if (!userToEditRole || !selectedRole) return;

        const { error } = await supabase
            .from('profiles')
            .update({ role_id: selectedRole })
            .eq('id', userToEditRole.id);

        if (error) {
            toast({
                title: 'Error',
                description: 'No se pudo actualizar el rol del usuario.',
                variant: 'destructive',
            });
        } else {
            toast({
                title: 'Rol Actualizado',
                description: `El rol de ${userToEditRole.email} ha sido actualizado.`,
            });
            fetchUsers();
            setEditRoleDialogOpen(false);
            setUserToEditRole(null);
        }
    }

    const handleDeleteClick = (user: UserWithEntities) => {
        setUserToDelete(user);
        setDeleteDialogOpen(true);
    }

    const handleDeleteUser = async () => {
        if (!userToDelete) return;

        setIsDeleting(true);

        try {
            const result = await deleteUserAction(userToDelete.id);

            if (!result.success) {
                toast({
                    title: 'Error',
                    description: result.error || 'No se pudo eliminar el usuario.',
                    variant: 'destructive',
                });
                return;
            }

            if (result.warning) {
                toast({
                    title: 'Usuario Parcialmente Eliminado',
                    description: result.warning,
                    variant: 'destructive',
                });
            } else {
                toast({
                    title: 'Usuario Eliminado',
                    description: `${userToDelete.email} ha sido eliminado completamente.`,
                });
            }

            fetchUsers();
            setDeleteDialogOpen(false);
            setUserToDelete(null);
        } catch (error: any) {
            console.error('Error eliminando usuario:', error);
            toast({
                title: 'Error',
                description: error.message || 'No se pudo eliminar el usuario.',
                variant: 'destructive',
            });
        } finally {
            setIsDeleting(false);
        }
    }

    const getEntityName = (entityId: string) => {
        return entities.find(e => e.id === entityId)?.name || 'Entidad';
    };

    const getPermissionLabels = (assignment: EntityUser) => {
        const permissions = [];
        if (assignment.can_register_expenses) permissions.push('Gastos');
        if (assignment.can_register_incomes) permissions.push('Ingresos');
        if (assignment.can_view_totals) permissions.push('Totales');
        return permissions;
    };

    return (
        <div className="flex min-h-screen w-full flex-col">
            <Header />
            <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>Catálogo de Usuarios</CardTitle>
                            <CardDescription>Administra los usuarios del sistema, roles y permisos por entidad</CardDescription>
                        </div>
                        <Dialog open={isInviteUserDialogOpen} onOpenChange={setInviteUserDialogOpen}>
                            <DialogTrigger asChild>
                                <Button>
                                    <UserPlus className="mr-2 h-4 w-4" />
                                    Invitar Usuario
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                    <DialogTitle>Invitar Nuevo Usuario</DialogTitle>
                                </DialogHeader>
                                <InviteUserForm
                                    onUserInvited={handleUserInvited}
                                    entities={entities}
                                />
                            </DialogContent>
                        </Dialog>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Rol Global</TableHead>
                                    <TableHead>Entidades</TableHead>
                                    <TableHead className="text-right">Acciones</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {users.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                                            No hay usuarios registrados
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    users.map((user) => {
                                        const entityCount = user.entity_assignments?.length || 0;

                                        return (
                                            <TableRow key={user.id}>
                                                <TableCell className="font-medium">
                                                    {user.email || 'Sin email'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant={user.role_name === 'admin' ? 'default' : 'secondary'}>
                                                        {user.role_name === 'admin' ? 'Administrador' : 'Empleado'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    {entityCount === 0 ? (
                                                        <span className="text-muted-foreground text-sm">Sin entidades</span>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            <Badge variant="outline" className="gap-1">
                                                                <Building2 className="h-3 w-3" />
                                                                {entityCount} {entityCount === 1 ? 'entidad' : 'entidades'}
                                                            </Badge>
                                                            <Popover>
                                                                <PopoverTrigger asChild>
                                                                    <Button variant="ghost" size="sm" className="h-6 text-xs">
                                                                        Ver detalles
                                                                    </Button>
                                                                </PopoverTrigger>
                                                                <PopoverContent className="w-80">
                                                                    <div className="space-y-2">
                                                                        <h4 className="font-semibold text-sm">Entidades asignadas</h4>
                                                                        <div className="space-y-2">
                                                                            {user.entity_assignments?.map((assignment) => (
                                                                                <div key={assignment.id} className="p-2 border rounded-md">
                                                                                    <div className="font-medium text-sm mb-1 flex items-center gap-2">
                                                                                        <Building2 className="h-3 w-3" />
                                                                                        {getEntityName(assignment.entity_id)}
                                                                                    </div>
                                                                                    <div className="flex flex-wrap gap-1">
                                                                                        {getPermissionLabels(assignment).map((label) => (
                                                                                            <Badge key={label} variant="secondary" className="text-xs">
                                                                                                {label}
                                                                                            </Badge>
                                                                                        ))}
                                                                                    </div>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                </PopoverContent>
                                                            </Popover>
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleEditRoleClick(user)}
                                                            title="Editar rol"
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleManageEntitiesClick(user)}
                                                            title="Gestionar permisos de entidades"
                                                        >
                                                            <Settings className="h-4 w-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleDeleteClick(user)}
                                                            title="Eliminar usuario"
                                                        >
                                                            <Trash2 className="h-4 w-4 text-destructive" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* Dialog de gestión de entidades */}
                <Dialog open={isManageEntitiesDialogOpen} onOpenChange={setManageEntitiesDialogOpen}>
                    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>
                                Gestionar Entidades: {userToManage?.email}
                            </DialogTitle>
                        </DialogHeader>
                        {userToManage && (
                            <ManageUserEntitiesForm
                                user={userToManage}
                                entities={entities}
                                onEntitiesUpdated={handleEntitiesUpdated}
                            />
                        )}
                    </DialogContent>
                </Dialog>

                {/* Dialog de edición de rol */}
                <Dialog open={isEditRoleDialogOpen} onOpenChange={setEditRoleDialogOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Editar Rol de Usuario</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label>Usuario</Label>
                                <div className="text-sm font-medium">{userToEditRole?.email}</div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="role-select">Rol</Label>
                                <Select value={selectedRole} onValueChange={setSelectedRole}>
                                    <SelectTrigger id="role-select">
                                        <SelectValue placeholder="Selecciona un rol" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {roles.map((role) => (
                                            <SelectItem key={role.id} value={role.id}>
                                                {role.name === 'admin' ? 'Administrador' :
                                                 role.name === 'employee' ? 'Empleado' :
                                                 role.name}
                                                {role.description && (
                                                    <span className="text-muted-foreground text-xs ml-2">
                                                        - {role.description}
                                                    </span>
                                                )}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => setEditRoleDialogOpen(false)}>
                                Cancelar
                            </Button>
                            <Button onClick={handleRoleUpdate}>
                                Guardar Cambios
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Dialog de confirmación de eliminación */}
                <Dialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Confirmar Eliminación</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <p className="text-sm text-muted-foreground">
                                ¿Estás seguro de que deseas eliminar al usuario <span className="font-semibold">{userToDelete?.email}</span>?
                            </p>
                            <p className="text-sm text-destructive font-medium">
                                Esta acción no se puede deshacer. Se eliminarán:
                            </p>
                            <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
                                <li>El perfil del usuario</li>
                                <li>Todas sus asignaciones de entidades</li>
                                <li>Su cuenta de Authentication</li>
                            </ul>
                        </div>
                        <DialogFooter>
                            <Button
                                variant="outline"
                                onClick={() => setDeleteDialogOpen(false)}
                                disabled={isDeleting}
                            >
                                Cancelar
                            </Button>
                            <Button
                                variant="destructive"
                                onClick={handleDeleteUser}
                                disabled={isDeleting}
                            >
                                {isDeleting ? 'Eliminando...' : 'Eliminar Usuario'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </main>
        </div>
    );
}
