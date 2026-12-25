import { ref, type ComputedRef, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarRevisionQueSeCorrige } from '@/modulos/core/composables/usar-revision-que-se-corrige';
import type {
  CargoParaCobrar,
  ClienteParaCobrar,
  CobroConDetalle,
  CuentaParaDepositar,
  RetencionPorDescontar,
} from '../../servicios/tipos-de-cobros';
import type { EdicionDeCobro, ResumenDelCobro } from './edicion-de-cobro';
import { solicitudDeCobro } from './edicion-de-cobro';
import { conCargosDeRetencion } from './cargo-de-la-retencion';
import { enviarCobro } from './enviar-cobro';
import { erroresDelCobro } from './errores-del-cobro';
import { marcarLaRetencion, retencionSinMarcar } from './retencion-sin-marcar';
import { tituloDeDocumento } from '../detalles-de-documento';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { usarSegundaPersona } from '../saldos/usar-segunda-persona';
import { resumenDeConfirmacion } from './resumen-del-cobro';

interface Elegibles {
  clientes: Ref<ClienteParaCobrar[]>;
  cuentas: Ref<CuentaParaDepositar[]>;
  cargos: Ref<CargoParaCobrar[]>;
  retenciones: Ref<RetencionPorDescontar[]>;
  fallo: Ref<string | null>;
  resumen: ComputedRef<ResumenDelCobro>;
  diferencias: ComputedRef<{ cargoId: string; monto: string }[]>;
}

const nombreDelCliente = (edicion: EdicionDeCobro, { clientes }: Elegibles): string =>
  clientes.value.find(({ id }) => id === edicion.clienteId)?.nombre ?? '';

/** El texto de confirmación con los nombres que el usuario eligió (cliente y cuenta). */
function mensajeDeConfirmacion(
  edicion: EdicionDeCobro,
  { clientes, cuentas, resumen, diferencias }: Elegibles,
): string {
  return resumenDeConfirmacion(edicion, resumen.value, {
    diferencias: diferencias.value,
    cliente: clientes.value.find(({ id }) => id === edicion.clienteId)?.nombre ?? '',
    cuenta: cuentas.value.find(({ id }) => id === edicion.cuentaBancariaId)?.nombre ?? null,
    facturas: Object.keys(edicion.aplicado).filter((id) => edicion.aplicado[id]).length,
    retenciones: edicion.retencionesNuevas.length + edicion.retencionesElegidas.length,
  });
}

const erroresDeLoElegido = (edicion: EdicionDeCobro, { cargos, fallo, retenciones }: Elegibles) =>
  erroresDelCobro(edicion, cargos.value, { fallaLaCuenta: fallo.value !== null, retenciones: retenciones.value });

/** El envío, con la autorización de otra persona si el servidor la pide. */
function usarEnvioDelCobro(edicion: EdicionDeCobro, elegibles: Elegibles) {
  const segunda = usarSegundaPersona();
  // Una por cobro y no cambia al reintentar: si la respuesta se pierde, no salen dos recibos.
  let claveDeIdempotencia: string = crypto.randomUUID();

  function enviarLoEscrito(): Promise<CobroConDetalle> {
    const diferenciasMenores = elegibles.diferencias.value;
    const solicitud = {
      ...solicitudDeCobro(conCargosDeRetencion(edicion, elegibles.retenciones.value, elegibles.cargos.value)),
      ...(diferenciasMenores.length > 0 ? { diferenciasMenores } : {}),
      claveDeIdempotencia,
    };
    return enviarCobro(solicitud, segunda, nombreDelCliente(edicion, elegibles));
  }
  const otroCobro = (): void => void (claveDeIdempotencia = crypto.randomUUID());

  return { enviarLoEscrito, segunda, otroCobro };
}

/**
 * Si una factura se cobra completa teniendo una retención sin marcar, pregunta. «Marcarla» la marca, baja el dinero y
 * deja que la persona revise antes de registrar.
 */
async function confirmarRetencionesSinMarcar(edicion: EdicionDeCobro, { cargos, retenciones }: Elegibles) {
  const caso = retencionSinMarcar(edicion, retenciones.value, cargos.value);
  if (!caso) return true;
  const pagoCompleto = await usarAvisos().confirmar({
    titulo: 'Retención sin marcar',
    mensaje: `${tituloDeDocumento(caso.cargo)}: tiene una retención de ${enQuetzales(caso.montoCentavos)} sin marcar. ¿El cliente pagó completo?`,
    textoConfirmar: `Sí, pagó ${enQuetzales(caso.cobradoCentavos)}`,
    textoCancelar: 'Marcarla',
  });
  if (!pagoCompleto) marcarLaRetencion(edicion, caso, { disponibles: retenciones.value, cargos: cargos.value });
  return pagoCompleto;
}

const enQuetzales = (centavos: number): string => formatearMonto(centavosATexto(centavos));

/** Revisar lo escrito, confirmar con el resumen de lo que va a pasar y enviar; los errores del servidor vuelven a su campo. */
export function usarRegistroDeCobro(edicion: EdicionDeCobro, elegibles: Elegibles) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const resultado = ref<CobroConDetalle | null>(null);
  const { enviarLoEscrito, segunda, otroCobro } = usarEnvioDelCobro(edicion, elegibles);

  const revisar = usarRevisionQueSeCorrige(errores, () => erroresDeLoElegido(edicion, elegibles));

  async function registrar(): Promise<boolean> {
    if (!revisar()) return false;
    if (!(await confirmarRetencionesSinMarcar(edicion, elegibles))) return false;
    const aceptado = await avisos.confirmar({
      titulo: 'Confirmar el cobro',
      mensaje: mensajeDeConfirmacion(edicion, elegibles),
      textoConfirmar: 'Registrar el cobro',
    });
    if (!aceptado) return false;
    return enviar(async () => void (resultado.value = await enviarLoEscrito()));
  }

  return { registrar, resultado, errores, enviando, segunda, otroCobro };
}
