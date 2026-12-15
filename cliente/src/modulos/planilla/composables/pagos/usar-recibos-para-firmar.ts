import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPagos } from '../../servicios/pagos.api';
import { apiRetiros } from '../../servicios/retiros.api';
import type { ConstanciaDeEntrega, Pago, Retiro } from '../../servicios/pagos.tipos';
import {
  elegirConstancia,
  elegirParaTodos,
  entregasPorPago,
  gruposParaFirmar,
  resumenDeEntregas,
  retirosDelCustodio,
  totalPendiente,
  type ConstanciasElegidas,
  type GrupoParaFirmar,
} from './recibos-para-firmar';

const SIN_RETIROS: Retiro[] = [];
const SIN_PAGOS: Pago[] = [];

/** Los pagos de los retiros abiertos que lleva quien mira; sin retiros propios no se piden pagos. */
async function traerLoQueFalta(usuarioId: string | null): Promise<{ retiros: Retiro[]; pagos: Pago[] }> {
  const retiros = retirosDelCustodio(await apiRetiros.listar('abierto'), usuarioId);
  if (retiros.length === 0) return { retiros, pagos: SIN_PAGOS };
  const porRetiro = await Promise.all(
    retiros.map((retiro) => apiPagos.listar({ retiroId: retiro.id, estado: 'vigente' })),
  );
  return { retiros, pagos: porRetiro.flat() };
}

/** Manda las entregas marcadas, un pago a la vez, después de confirmar con un resumen. */
function usarMarcadoDeEntregas(grupos: () => GrupoParaFirmar[], alTerminar: () => Promise<void>) {
  const { enviando, enviar } = usarFormulario();
  const elegidas = ref<ConstanciasElegidas>({});

  async function marcar(): Promise<void> {
    const confirmado = await usarAvisos().confirmar({
      titulo: 'Marcar las entregas',
      mensaje: resumenDeEntregas(elegidas.value),
      textoConfirmar: 'Marcar como entregados',
    });
    if (!confirmado) return;
    const envios = entregasPorPago(grupos(), elegidas.value);
    const bien = await enviar(async () => {
      for (const envio of envios) await apiPagos.entregar(envio.pagoId, envio.entregas);
    });
    if (bien) usarAvisos().exito('Entregas marcadas.');
    elegidas.value = {};
    await alTerminar();
  }
  return { elegidas, enviando, marcar };
}

/** «Recibos para firmar»: lo que el custodio entrega y marca, con la firma o la huella de cada persona. */
export function usarRecibosParaFirmar() {
  const usuarioId = usarSesion().usuario?.id ?? null;
  const vacio = { retiros: SIN_RETIROS, pagos: SIN_PAGOS };
  const carga = usarCarga(() => traerLoQueFalta(usuarioId), vacio, 'No se pudieron cargar los recibos.');
  const grupos = computed<GrupoParaFirmar[]>(() =>
    gruposParaFirmar(carga.datos.value.pagos, new Set(carga.datos.value.retiros.map((r) => r.id))),
  );
  const marcado = usarMarcadoDeEntregas(() => grupos.value, carga.cargar);
  const { elegidas } = marcado;
  return {
    ...marcado,
    cargando: carga.cargando,
    grupos,
    pendientes: computed(() => totalPendiente(grupos.value)),
    sinRetiros: computed(() => carga.datos.value.retiros.length === 0),
    elegir: (reciboId: string, constancia: ConstanciaDeEntrega) =>
      (elegidas.value = elegirConstancia(elegidas.value, { reciboId, constancia })),
    paraTodos: (constancia: ConstanciaDeEntrega) => (elegidas.value = elegirParaTodos(grupos.value, constancia)),
  };
}
