import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { FormaDelMostrador } from '../../servicios/mostrador.api';
import type { PermisosDeVenta } from './condicion-de-venta';

interface Puesto {
  forma: Ref<FormaDelMostrador | null>;
  esDirecta: Ref<boolean>;
}

/** Qué se puede ofrecer al vender aquí: según las funciones de la empresa, el permiso, la forma y la caja. */
export function usarPermisosDeVenta({ forma, esDirecta }: Puesto) {
  const sesion = usarSesion();
  return computed<PermisosDeVenta>(() => {
    const cartera = sesion.config('cuentas-por-cobrar.funciones.cartera', false);
    const credito = sesion.config('cuentas-por-cobrar.funciones.credito', false);
    const conPermiso = sesion.puede('cuentas-por-cobrar.ventas.credito');
    return {
      puedeFiar: cartera && credito && conPermiso && forma.value?.admiteCredito === true,
      cartera,
      esDirecta: esDirecta.value,
      cajaEncendida: sesion.config('cuentas-por-cobrar.funciones.caja', false),
      pedidos: sesion.config('cuentas-por-cobrar.pedidos.habilitados', true),
    };
  });
}
