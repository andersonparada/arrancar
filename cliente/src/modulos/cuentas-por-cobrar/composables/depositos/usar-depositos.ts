import { computed, onMounted, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoDeEfectivo } from '../../servicios/tipos-de-depositos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { DEPOSITOS_POR_PAGINA } from './lista-de-depositos';

/** Trae los depósitos; si falla avisa y, sin nada que mostrar, deja el aviso de reintentar. */
function usarListaDeDepositos() {
  const avisos = usarAvisos();
  const depositos = ref<DepositoDeEfectivo[]>([]);
  const cargando = ref(true);
  const fallo = ref(false);

  async function cargar(): Promise<void> {
    cargando.value = true;
    try {
      depositos.value = (await apiDepositosDeEfectivo.listar(1, DEPOSITOS_POR_PAGINA)).filas;
      fallo.value = false;
    } catch (error) {
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar la lista de depósitos.');
    } finally {
      cargando.value = false;
    }
  }

  onMounted(cargar);
  return { depositos, cargando, fallo, cargar };
}

/** La ventana que pide el motivo para anular el depósito elegido. */
function usarAnulacion(aAnular: { value: DepositoDeEfectivo | null }, alTerminar: () => unknown) {
  return usarVentanaDeAccion<{ motivo: string }, DepositoDeEfectivo>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => apiDepositosDeEfectivo.anular(aAnular.value!.id, motivo.trim()),
    exito: 'Depósito anulado: los recibos vuelven a estar por depositar.',
    alTerminar,
  });
}

/** La pantalla «Depósitos de efectivo»: la lista y la anulación de un depósito con su motivo. */
export function usarDepositos() {
  const sesion = usarSesion();
  const lista = usarListaDeDepositos();
  const aAnular = ref<DepositoDeEfectivo | null>(null);
  const anulacion = usarAnulacion(aAnular, lista.cargar);
  const pedirAnular = (deposito: DepositoDeEfectivo): void => {
    aAnular.value = deposito;
    anulacion.abrir();
  };
  const puedeAnular = computed(() => sesion.puede('cuentas-por-cobrar.cobros.anular-deposito-de-efectivo'));
  return { ...lista, anulacion, puedeAnular, pedirAnular };
}
