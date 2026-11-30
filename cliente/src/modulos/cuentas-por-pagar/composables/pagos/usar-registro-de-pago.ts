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

const contextoDeErrores = (datos: ParaPagar, { notas, cheques }: Elegibles) => ({
  datos,
  notas: notas.value,
  cheques: cheques.value,
  hoy: fechaDeHoy(),
});

/** Lo que el resumen necesita saber de la nota o del cheque de Bancos que se eligió. */
const contextoDelResumen = (edicion: EdicionDePago, datos: ParaPagar, { notas, cheques }: Elegibles) => ({
  datos,
  nota: notaElegida(edicion, notas.value),
  cheque: chequeElegido(edicion, cheques.value),
});

/** Validar, confirmar con el resumen de lo que va a pasar y enviar; los errores del servidor vuelven a su campo. */
export function usarRegistroDePago(edicion: EdicionDePago, datos: Ref<ParaPagar | null>, elegibles: Elegibles) {
  const { enviando, errores, enviar } = usarFormulario();
  const resultado = ref<PagoRegistrado | null>(null);

  async function registrar(): Promise<boolean> {
    const paraPagar = datos.value;
    if (!paraPagar) return false;
    errores.value = erroresDelPago(edicion, contextoDeErrores(paraPagar, elegibles));
    if (Object.keys(errores.value).length > 0) return false;
    if (!(await confirmarElPago(edicion, contextoDelResumen(edicion, paraPagar, elegibles)))) return false;
    const lineas = lineasDelPago(edicion, paraPagar);
    const solicitud = solicitudDePago(edicion, paraPagar);
    const guardado = await enviar(async () => {
      resultado.value = await apiPagos.registrar(solicitud);
    });
    if (!guardado) errores.value = repartirErroresDelServidor(errores.value, lineas);
    return guardado;
  }
  return { enviando, errores, resultado, registrar };
}
