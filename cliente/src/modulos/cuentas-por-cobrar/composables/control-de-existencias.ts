import type { usarSesion } from '@/modulos/core/almacenes/sesion';

type Sesion = Pick<ReturnType<typeof usarSesion>, 'moduloActivo' | 'config'>;

/** Lo que la sesión declara: la empresa controla existencias (Inventarios activo y la función encendida). */
export const controlaExistencias = (sesion: Sesion): boolean =>
  sesion.moduloActivo('inventarios') && sesion.config('cuentas-por-cobrar.funciones.control_de_existencias', false);
