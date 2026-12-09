import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiAplicaciones, type SaldoDeDocumento } from '../../servicios/aplicaciones.api';
import { usarClientesDelCobro } from '../cobros/usar-datos-del-cobro';
import { aplicarAlMasViejo } from '../cobros/edicion-de-cobro';
import {
  erroresDeAplicacion,
  erroresPorFactura,
  resumenDeAplicacion,
  resumenDeConfirmacion,
  separarPorCompatibilidad,
  solicitudDeAplicacion,
  type MontosAplicados,
} from './edicion-de-aplicacion';
import { usarQuitarAplicacion } from './usar-quitar-aplicacion';
import { usarAplicacionesDeLaNota, usarSaldosDelCliente } from './usar-saldos-del-cliente';

/** Lo elegido: el cliente, su nota y cuánto rebaja de cada factura. La nota cambia con el cliente. */
function usarEleccion(clienteInicial: string | null, notaInicial: string | null) {
  const clienteId = ref<string | null>(clienteInicial);
  const notaId = ref<string | null>(notaInicial);
  const montos = ref<MontosAplicados>({});
  const saldos = usarSaldosDelCliente(clienteId);
  const notas = computed(() => saldos.datos.value?.abonos ?? []);
  const nota = computed(() => notas.value.find(({ id }) => id === notaId.value) ?? null);
  // Con una sola nota con saldo no hay nada que elegir; si la pedida ya no tiene saldo, se deja ver el aviso.
  watch(notas, (lista) => {
    if (!lista.some(({ id }) => id === notaId.value)) notaId.value = lista.length === 1 ? lista[0]!.id : null;
  });
  watch(clienteId, () => {
    notaId.value = null;
    montos.value = {};
  });
  watch(notaId, () => (montos.value = {}));
  const reparto = computed(() => separarPorCompatibilidad(nota.value, saldos.datos.value?.cargos ?? []));
  const resumen = computed(() => resumenDeAplicacion(nota.value, montos.value));
  return { clienteId, notaId, montos, saldos, notas, nota, reparto, resumen };
}

type Eleccion = ReturnType<typeof usarEleccion>;

const TEXTOS_DE_CONFIRMACION = { titulo: 'Confirmar la aplicación', textoConfirmar: 'Aplicar la nota' };

/** Llena los montos desde la factura más vieja con lo que le queda libre a la nota; el servidor valida el reparto. */
function repartirDesdeLaMasVieja({ nota, reparto, montos }: Eleccion): void {
  const libre = nota.value ? (aCentavos(nota.value.saldo) ?? 0) : 0;
  montos.value = aplicarAlMasViejo(reparto.value.compatibles, libre);
}

/** Aplicar con su resumen de confirmación; los errores del servidor vuelven a la fila de su factura. */
function usarAplicacion(eleccion: Eleccion, nombreDelCliente: () => string, alTerminar: () => Promise<unknown>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  async function enviarAplicacion(nota: SaldoDeDocumento): Promise<boolean> {
    const solicitud = solicitudDeAplicacion(eleccion.reparto.value.compatibles, eleccion.montos.value);
    const bien = await enviar(() => apiAplicaciones.aplicar(nota.id, solicitud));
    if (!bien) errores.value = erroresPorFactura(errores.value, solicitud);
    return bien;
  }

  async function aplicar(): Promise<boolean> {
    const { nota, reparto, montos, resumen } = eleccion;
    errores.value = erroresDeAplicacion(nota.value, reparto.value.compatibles, montos.value);
    if (Object.keys(errores.value).length > 0 || !nota.value) return false;
    const aceptado = await avisos.confirmar({
      ...TEXTOS_DE_CONFIRMACION,
      mensaje: resumenDeConfirmacion(nota.value, resumen.value, nombreDelCliente()),
    });
    if (!aceptado || !(await enviarAplicacion(nota.value))) return false;
    avisos.exito('Nota aplicada.');
    montos.value = {};
    await alTerminar();
    return true;
  }
  return { repartir: () => repartirDesdeLaMasVieja(eleccion), aplicar, enviando, errores };
}

/** La pantalla «Aplicar nota de crédito»: cliente, nota con saldo, facturas y montos; ver y quitar lo ya aplicado. */
export function usarAplicarNota(clienteInicial: string | null, notaInicial: string | null) {
  const clientes = usarClientesDelCobro();
  const eleccion = usarEleccion(clienteInicial, notaInicial);
  const aplicadas = usarAplicacionesDeLaNota(eleccion.notaId);
  const nombre = () => clientes.clientes.value.find(({ id }) => id === eleccion.clienteId.value)?.nombre ?? '';
  const recargar = (): Promise<unknown> => Promise.all([eleccion.saldos.recargar(), aplicadas.recargar()]);
  const aplicacion = usarAplicacion(eleccion, nombre, recargar);
  const quitar = usarQuitarAplicacion(recargar);
  return { ...eleccion, clientes, aplicadas, aplicacion, quitar };
}
