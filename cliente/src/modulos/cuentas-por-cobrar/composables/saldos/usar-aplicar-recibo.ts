import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiSaldos } from '../../servicios/saldos.api';
import type { SaldoDeDocumento } from '../../servicios/tipos-de-aplicaciones';
import type { ReciboConSaldo } from '../../servicios/tipos-de-saldos';
import {
  erroresDeAplicacion,
  erroresPorFactura,
  resumenDeAplicacion,
  separarPorCompatibilidad,
  solicitudDeAplicacion,
  type MontosAplicados,
} from '../aplicaciones/edicion-de-aplicacion';
import { aplicarAlMasViejo } from '../cobros/edicion-de-cobro';
import { origenAplicable, resumenDeAplicarRecibo } from './edicion-de-recibo';

export interface DatosDeAplicar {
  recibos: Ref<ReciboConSaldo[]>;
  cargos: Ref<SaldoDeDocumento[]>;
  cliente: () => string;
  alTerminar: () => Promise<unknown>;
}

/** El recibo elegido, cuánto paga de cada factura y lo que va quedando. */
function usarReparto({ recibos, cargos }: DatosDeAplicar) {
  const elegidoId = ref<string | null>(null);
  const montos = ref<MontosAplicados>({});
  const recibo = computed(() => recibos.value.find(({ cobroId }) => cobroId === elegidoId.value) ?? null);
  const origen = computed(() => (recibo.value ? origenAplicable(recibo.value) : null));
  const reparto = computed(() => separarPorCompatibilidad(origen.value, cargos.value));
  const resumen = computed(() => resumenDeAplicacion(origen.value, montos.value));
  watch(elegidoId, () => (montos.value = {}));
  return { elegidoId, montos, recibo, origen, reparto, resumen };
}

type Reparto = ReturnType<typeof usarReparto>;

function repartirDesdeLaMasVieja({ recibo, reparto, montos }: Reparto): void {
  const libre = aCentavos(recibo.value?.libre ?? '') ?? 0;
  montos.value = aplicarAlMasViejo(reparto.value.compatibles, libre);
}

/** Envía lo repartido; los errores del servidor vuelven a la fila de su factura. */
function usarEnvioDeAplicacion(reparto: Reparto) {
  const { enviando, errores, enviar } = usarFormulario();
  async function enviarAplicacion(cobroId: string): Promise<boolean> {
    const solicitud = solicitudDeAplicacion(reparto.reparto.value.compatibles, reparto.montos.value);
    const bien = await enviar(() => apiSaldos.aplicarRecibo(cobroId, solicitud.aplicaciones));
    if (!bien) errores.value = erroresPorFactura(errores.value, solicitud);
    return bien;
  }
  return { enviando, errores, enviarAplicacion };
}

const CONFIRMACION = { titulo: 'Confirmar la aplicación', textoConfirmar: 'Aplicar' };

/** Aplicar el saldo a favor de un recibo a las facturas, con su resumen antes de enviar. */
export function usarAplicarRecibo(datos: DatosDeAplicar) {
  const avisos = usarAvisos();
  const reparto = usarReparto(datos);
  const { enviando, errores, enviarAplicacion } = usarEnvioDeAplicacion(reparto);

  async function aplicar(): Promise<void> {
    const { recibo, origen, montos, resumen } = reparto;
    errores.value = erroresDeAplicacion(origen.value, reparto.reparto.value.compatibles, montos.value);
    if (Object.keys(errores.value).length > 0 || !recibo.value) return;
    const mensaje = resumenDeAplicarRecibo(recibo.value, resumen.value, datos.cliente());
    if (!(await avisos.confirmar({ ...CONFIRMACION, mensaje }))) return;
    if (!(await enviarAplicacion(recibo.value.cobroId))) return;
    avisos.exito('Saldo a favor aplicado.');
    reparto.elegidoId.value = null;
    await datos.alTerminar();
  }

  return { ...reparto, aplicar, repartir: () => repartirDesdeLaMasVieja(reparto), enviando, errores };
}
