import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

const PARA_REGISTRAR = [
  'cuentas-por-cobrar.compensaciones.crear',
  'cuentas-por-cobrar.documentos.ver',
  'cuentas-por-cobrar.cobros.crear',
  'cuentas-por-pagar.pagos.ver',
  'cuentas-por-pagar.pagos.emitir',
];

const PARA_ANULAR = [
  'cuentas-por-cobrar.compensaciones.anular',
  'cuentas-por-cobrar.cobros.anular',
  'cuentas-por-pagar.pagos.anular',
];

/** Compensar y anular tocan las dos mitades: se ofrecen solo con todos sus permisos y con lo que se debe activo. */
export function usarPermisosDeCompensaciones() {
  const sesion = usarSesion();
  const conTodo = (permisos: string[]) =>
    sesion.moduloActivo('cuentas-por-pagar') && permisos.every((permiso) => sesion.puede(permiso));
  return {
    registrar: computed(() => sesion.config('cuentas-por-cobrar.funciones.cartera', false) && conTodo(PARA_REGISTRAR)),
    anular: computed(() => conTodo(PARA_ANULAR)),
  };
}
