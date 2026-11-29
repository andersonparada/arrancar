import { computed, type Ref } from 'vue';
import type { ChequeDeApertura, NotaParaLigar, ParaPagar } from '../../servicios/pagos.api';
import { fechaDeHoy } from '../dinero';
import { chequeElegido } from './cheques-de-apertura';
import {
  esFormaDeApertura,
  lineasDelPago,
  retencionDelPago,
  totalDelPago,
  type EdicionDePago,
  type LineaDelPago,
} from './edicion-de-pago';
import { ayudaDeLaFecha, fechaMaximaDelPago, notaElegida } from './fechas-del-pago';
import { textoDelBoton } from './resumen-del-pago';
import { avisosDeLaVista, fechaFijaDeLaVista } from './vista-del-pago';

/** Lo que se dice de la fecha: la última que deja elegir, la que no se puede cambiar y la ayuda bajo el campo. */
function usarFechasDeLaVista(
  edicion: EdicionDePago,
  datos: Ref<ParaPagar | null>,
  elegido: { lineas: Ref<LineaDelPago[]>; cheque: Ref<ChequeDeApertura | null> },
) {
  const { lineas, cheque } = elegido;
  return {
    fechaMaxima: computed(() => fechaMaximaDelPago(edicion.forma, fechaDeHoy())),
    fechaFija: computed(() => fechaFijaDeLaVista(edicion, datos.value, cheque.value)),
    ayudaDeLaFecha: computed(() =>
      datos.value ? ayudaDeLaFecha(edicion, { datos: datos.value, lineas: lineas.value }) : '',
    ),
  };
}

/** Lo que la pantalla muestra y que sale de lo escrito: líneas, total, avisos, fechas y textos. */
export function usarVistaDelPago(
  edicion: EdicionDePago,
  datos: Ref<ParaPagar | null>,
  elegibles: { notas: Ref<NotaParaLigar[]>; cheques: Ref<ChequeDeApertura[]> },
) {
  const { notas, cheques } = elegibles;
  const hoy = fechaDeHoy();
  const lineas = computed(() => (datos.value ? lineasDelPago(edicion, datos.value) : []));
  const cheque = computed(() => chequeElegido(edicion, cheques.value));
  const avisos = computed(() => {
    if (!datos.value) return [];
    const nota = notaElegida(edicion, notas.value);
    return avisosDeLaVista(edicion, datos.value, { lineas: lineas.value, nota, cheque: cheque.value, hoy });
  });
  return {
    lineas,
    avisos,
    total: computed(() => totalDelPago(lineas.value)),
    retencion: computed(() => (esFormaDeApertura(edicion.forma) ? 0 : retencionDelPago(lineas.value))),
    ...usarFechasDeLaVista(edicion, datos, { lineas, cheque }),
    textoDelBoton: computed(() => textoDelBoton(edicion.forma)),
  };
}
