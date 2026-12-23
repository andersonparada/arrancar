import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formasDisponibles } from './formas-del-cobro';

/** Se ofrece «Cobrar» a quien tiene el permiso y solo si queda alguna forma de cobrar aquí. */
export function usarPuedeCobrar() {
  const sesion = usarSesion();
  return computed(
    () =>
      sesion.puede('cuentas-por-cobrar.cobros.crear') &&
      formasDisponibles({
        bancosActivo: sesion.moduloActivo('bancos'),
        libroDeVentasActivo: sesion.moduloActivo('libro-de-ventas'),
        puedeCobrarDirecto: sesion.puede('cuentas-por-cobrar.cobros.directo'),
      }).length > 0,
  );
}
