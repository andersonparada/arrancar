import type { ResumenSesion } from '../servicios/sesion.api';

/** Un almacén en memoria que hace de `localStorage` en las pruebas de la guía. */
export function almacenEnMemoria() {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: (clave: string) => datos.get(clave) ?? null,
    setItem: (clave: string, valor: string) => void datos.set(clave, valor),
  };
}

/** Una sesión con empresa activa, los módulos base y los permisos de los pasos del core y de Empresas. */
export function resumenDePrueba(extra: Partial<ResumenSesion> = {}): ResumenSesion {
  return {
    usuario: { id: 'u1', usuario: 'ana', nombre: 'Ana', esSuperacceso: false },
    empresa: { id: 'e1', nombre: 'Finca', cuentaId: 'c1', cuentaNombre: 'Cuenta' },
    roles: [],
    modulosActivos: ['core', 'empresas'],
    permisos: ['empresas.ver', 'empresas.editar', 'roles.ver', 'roles.crear', 'usuarios.ver', 'usuarios.crear'],
    configuracion: {},
    empresasDisponibles: [],
    ...extra,
  };
}

export const avanceDePrueba = {
  pasos: [
    { clave: 'empresas.nit', hecho: true },
    { clave: 'empresas.razon-social', hecho: true },
    { clave: 'empresas.fecha-de-inicio', hecho: false },
    { clave: 'core.roles', hecho: false },
    { clave: 'core.usuarios', hecho: false },
  ],
};
