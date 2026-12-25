import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoConRecibos } from '../../servicios/tipos-de-depositos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { dejarAvisos } from './avisos-del-deposito';

/** La ficha de un depósito con sus recibos y, si se tiene el permiso, la anulación con su motivo. */
export function usarFichaDeDeposito(id: () => string) {
  const sesion = usarSesion();
  const { datos, cargando, fallo, cargar } = usarCarga<DepositoConRecibos | null>(
    () => apiDepositosDeEfectivo.obtener(id()),
    null,
    'No se pudo traer el depósito.',
  );
  const anulacion = usarVentanaDeAccion<{ motivo: string }, DepositoConRecibos>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => apiDepositosDeEfectivo.anular(id(), motivo.trim()),
    exito: 'Depósito anulado: los recibos vuelven a estar por depositar.',
    alTerminar: (anulado) => {
      dejarAvisos(id(), anulado.avisos);
      return cargar();
    },
  });
  const puedeAnular = computed(
    () => sesion.puede('cuentas-por-cobrar.cobros.anular-deposito-de-efectivo') && datos.value?.estado === 'vigente',
  );
  return { deposito: datos, cargando, fallo, cargar, anulacion, puedeAnular };
}
