import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { FormaDelMostrador } from '../../servicios/mostrador.api';
import type { PermisosDeVenta } from './condicion-de-venta';
import type { PermisosDeLaEntrega } from './edicion-de-entrega';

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
    const podriaFiar = cartera && credito && sesion.puede('cuentas-por-cobrar.ventas.credito');
    return {
      puedeFiar: podriaFiar && forma.value?.admiteCredito === true,
      formaSinCredito: podriaFiar && forma.value?.admiteCredito === false ? forma.value.nombre : null,
      cartera,
      esDirecta: esDirecta.value,
      cajaEncendida: sesion.config('cuentas-por-cobrar.funciones.caja', false),
      pedidos: sesion.config('cuentas-por-cobrar.pedidos.habilitados', true),
    };
  });
}

/** Qué puede hacer quien entrega un pedido: cobrarlo en la directa y dejarlo fiado. */
export function usarPermisosDeEntrega() {
  const sesion = usarSesion();
  return computed<PermisosDeLaEntrega>(() => ({
    cobrarSinTurno: sesion.puede('cuentas-por-cobrar.ventas.vender-sin-turno'),
    fiar:
      sesion.config('cuentas-por-cobrar.funciones.cartera', false) &&
      sesion.config('cuentas-por-cobrar.funciones.credito', false) &&
      sesion.puede('cuentas-por-cobrar.ventas.credito'),
  }));
}
