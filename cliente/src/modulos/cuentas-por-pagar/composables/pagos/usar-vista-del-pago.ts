import { computed, type Ref } from 'vue';
import type { ChequeDeApertura, NotaParaLigar, ParaPagar } from '../../servicios/pagos.api';
import { fechaDeHoy } from '../dinero';
import { chequeElegido } from './cheques-de-apertura';
import { lineasDelPago, totalDelPago, type EdicionDePago, type LineaDelPago } from './edicion-de-pago';
import { ayudaDeLaFecha, fechaMaximaDelPago, notaElegida } from './fechas-del-pago';
import { textoDelBoton } from './resumen-del-pago';
import { avisosDeLaVista, fechaFijaDeLaVista, retencionDeLaVista } from './vista-del-pago';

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

/** Lo elegido que alimenta los avisos: las notas y los cheques de Bancos y el tipo acordado del pago. */
interface Elegibles {
  notas: Ref<NotaParaLigar[]>;
  cheques: Ref<ChequeDeApertura[]>;
  tipoAcordado: Ref<string>;
}

function usarAvisosDeLaVista(edicion: EdicionDePago, datos: Ref<ParaPagar | null>, elegibles: Elegibles) {
  const hoy = fechaDeHoy();
  const lineas = computed(() => (datos.value ? lineasDelPago(edicion, datos.value) : []));
  const cheque = computed(() => chequeElegido(edicion, elegibles.cheques.value));
  const avisos = computed(() => {
    if (!datos.value) return [];
    const nota = notaElegida(edicion, elegibles.notas.value);
    const contexto = { lineas: lineas.value, nota, cheque: cheque.value, hoy };
    return avisosDeLaVista(edicion, datos.value, { ...contexto, tipoAcordado: elegibles.tipoAcordado.value });
  });
  return { lineas, cheque, avisos };
}

/** Lo que la pantalla muestra y que sale de lo escrito: líneas, total, avisos, fechas y textos. */
export function usarVistaDelPago(edicion: EdicionDePago, datos: Ref<ParaPagar | null>, elegibles: Elegibles) {
  const { lineas, cheque, avisos } = usarAvisosDeLaVista(edicion, datos, elegibles);
  return {
    lineas,
    avisos,
    total: computed(() => totalDelPago(lineas.value)),
    retencion: computed(() => retencionDeLaVista(edicion.forma, lineas.value)),
    ...usarFechasDeLaVista(edicion, datos, { lineas, cheque }),
    textoDelBoton: computed(() => textoDelBoton(edicion.forma)),
  };
}
