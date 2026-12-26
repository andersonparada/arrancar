import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPagos } from '../../servicios/pagos.api';
import type { ArchivoDeBanca, Pago } from '../../servicios/pagos.tipos';
import { apiRetiros } from '../../servicios/retiros.api';
import { recibosPorDeshacer } from './deshacer-entrega';
import { usarDeshacerEntrega } from './usar-deshacer-entrega';
import { accionesDelPago } from './acciones-de-pago';
import { numeroDelPago } from './detalles-de-pago';
import { usarCorreccionDePago } from './usar-correccion-de-pago';
import { usarAnulacionDePago } from './usar-anulacion-de-pago';
import { usarPermisosDePagos } from './usar-permisos-de-pagos';

/** La lista de una transferencia para la banca en línea: se pide solo cuando se necesita, porque trae cuentas completas. */
function usarArchivoDeBanca(pagoId: string) {
  const archivo = ref<ArchivoDeBanca | null>(null);
  const pidiendo = ref(false);

  async function pedir(): Promise<void> {
    pidiendo.value = true;
    try {
      archivo.value = await apiPagos.archivoDeBanca(pagoId);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo armar la lista para el banco.');
    } finally {
      pidiendo.value = false;
    }
  }
  return { archivo, pidiendo, pedir, cerrar: () => (archivo.value = null) };
}

/** Sin ver el retiro (o si falla la consulta) no se ofrece deshacer: el servidor tampoco lo dejaría. */
const estaAbierto = (retiroId: string): Promise<boolean> =>
  apiRetiros
    .obtener(retiroId)
    .then((retiro) => retiro.estado === 'abierto')
    .catch(() => false);

/** Las entregas del pago que se pueden deshacer; con un retiro hay que saber si sigue abierto. */
function usarEntregasPorDeshacer(pago: Ref<Pago | null>, alTerminar: () => Promise<void>) {
  const puede = usarPermisosDePagos().anular;
  const retiroAbierto = ref(false);
  watch(
    () => pago.value?.retiroId,
    async (retiroId) => {
      retiroAbierto.value = puede && !!retiroId && (await estaAbierto(retiroId));
    },
    { immediate: true },
  );
  return {
    recibos: computed(() => (puede && pago.value ? recibosPorDeshacer(pago.value, retiroAbierto.value) : [])),
    ventana: usarDeshacerEntrega({
      // El pago responde sus `avisos`; la ventana los muestra como advertencias.
      enviar: async (reciboId, motivo) => {
        const { avisos } = await apiPagos.deshacerEntrega(pago.value!.id, { reciboId, motivo });
        return { advertencias: avisos };
      },
      alTerminar,
    }),
  };
}

/** La ficha de un pago: sus recibos, anularlo y, en una transferencia, pedir la lista para la banca en línea. */
export function usarFichaDePago(pagoId: string) {
  const carga = usarCarga(() => apiPagos.obtener(pagoId), null, 'No se pudo cargar el pago.');
  const permisos = usarPermisosDePagos();
  const pago = carga.datos;
  const anulacion = usarAnulacionDePago({
    enviar: (datos) => apiPagos.anular(pagoId, datos),
    exito: 'Pago anulado: los recibos vuelven a quedar por pagar.',
    alTerminar: carga.cargar,
  });
  return {
    pago,
    cargando: carga.cargando,
    numero: computed(() => (pago.value ? numeroDelPago(pago.value) : '')),
    acciones: computed(() => (pago.value ? accionesDelPago(pago.value, permisos) : null)),
    anulacion,
    correccion: usarCorreccionDePago(pagoId, { pago, anular: anulacion.abrir, alTerminar: carga.cargar }),
    banca: usarArchivoDeBanca(pagoId),
    entregas: usarEntregasPorDeshacer(pago, carga.cargar),
  };
}
