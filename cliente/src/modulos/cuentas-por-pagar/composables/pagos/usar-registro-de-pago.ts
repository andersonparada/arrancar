import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiPagos,
  type ChequeDeApertura,
  type NotaParaLigar,
  type PagoRegistrado,
  type ParaPagar,
} from '../../servicios/pagos.api';
import { fechaDeHoy } from '../dinero';
import { lineasDelPago, solicitudDePago, type EdicionDePago } from './edicion-de-pago';
import { erroresDelPago, repartirErroresDelServidor } from './errores-del-pago';
import { chequeElegido } from './cheques-de-apertura';
import { notaElegida } from './fechas-del-pago';
import type { CasoDeMoneda } from './moneda-del-pago';
import { resumenDelPago, textoDelBoton, type ContextoDelResumen } from './resumen-del-pago';

/** Muestra el resumen de lo que va a pasar y pide confirmar; `true` si el usuario acepta. */
function confirmarElPago(edicion: EdicionDePago, contexto: Omit<ContextoDelResumen, 'hoy'>): Promise<boolean> {
  return usarAvisos().confirmar({
    titulo: 'Confirmar el pago',
    mensaje: resumenDelPago(edicion, { ...contexto, hoy: fechaDeHoy() }),
    textoConfirmar: textoDelBoton(edicion.forma),
  });
}

type Elegibles = { notas: Ref<NotaParaLigar[]>; cheques: Ref<ChequeDeApertura[]> };

/** Lo elegido (notas y cheques) y las monedas del pago. */
export type ContextoDelRegistro = Elegibles & { moneda: MonedaDelRegistro };

/** Lo que el pago sabe de sus monedas, para validar el tipo y decirlo en el resumen. */
export interface MonedaDelRegistro {
  caso: Ref<CasoDeMoneda | null>;
  codigo: Ref<string | null>;
  equivalente: Ref<string | null>;
}

const contextoDeErrores = (datos: ParaPagar, { notas, cheques, moneda }: ContextoDelRegistro) => ({
  datos,
  notas: notas.value,
  cheques: cheques.value,
  hoy: fechaDeHoy(),
  caso: moneda.caso.value,
});

/** Lo que el resumen necesita saber de la nota o del cheque de Bancos que se eligió. */
const contextoDelResumen = (
  edicion: EdicionDePago,
  datos: ParaPagar,
  { notas, cheques, moneda }: ContextoDelRegistro,
) => ({
  datos,
  nota: notaElegida(edicion, notas.value),
  cheque: chequeElegido(edicion, cheques.value),
  moneda: { codigo: moneda.codigo.value, caso: moneda.caso.value, equivalente: moneda.equivalente.value },
});

/** Validar, confirmar con el resumen de lo que va a pasar y enviar; los errores del servidor vuelven a su campo. */
export function usarRegistroDePago(
  edicion: EdicionDePago,
  datos: Ref<ParaPagar | null>,
  contexto: ContextoDelRegistro,
) {
  const { enviando, errores, enviar } = usarFormulario();
  const resultado = ref<PagoRegistrado | null>(null);

  async function registrar(): Promise<boolean> {
    const paraPagar = datos.value;
    if (!paraPagar) return false;
    errores.value = erroresDelPago(edicion, contextoDeErrores(paraPagar, contexto));
    if (Object.keys(errores.value).length > 0) return false;
    if (!(await confirmarElPago(edicion, contextoDelResumen(edicion, paraPagar, contexto)))) return false;
    const lineas = lineasDelPago(edicion, paraPagar);
    const solicitud = solicitudDePago(edicion, paraPagar, contexto.moneda.caso.value);
    const guardado = await enviar(async () => {
      resultado.value = await apiPagos.registrar(solicitud);
    });
    if (!guardado) errores.value = repartirErroresDelServidor(errores.value, lineas);
    return guardado;
  }
  return { enviando, errores, resultado, registrar };
}
