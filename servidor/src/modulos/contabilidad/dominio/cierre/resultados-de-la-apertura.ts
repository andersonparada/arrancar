/** Lo que traen las partidas de apertura sobre lo ganado antes de empezar. */
export interface ResultadosDeLaApertura {
  /** Alguna línea en una cuenta de resultados. */
  hayVentasOGastos: boolean;
  /** Alguna línea en una cuenta del rubro «Resultado del ejercicio». */
  hayResultadoDelEjercicio: boolean;
}

export interface AvisoDeResultados {
  codigo:
    | 'apertura_sin_resultados'
    | 'apertura_resultado_en_una_cifra'
    | 'apertura_con_resultados_del_anio_anterior'
    | 'apertura_con_ganancia_del_anio_anterior';
  mensaje: string;
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Cómo se nombra lo que va del 1 de enero al día en que empieza la contabilidad. */
function antesDeEmpezar(mes: number): { de: string; en: string } {
  if (mes === 1) return { de: 'de los primeros días de enero', en: 'a inicios de enero' };
  if (mes === 2) return { de: 'de enero', en: 'en enero' };
  const ultimo = MESES[mes - 2]!;
  return { de: `de enero a ${ultimo}`, en: `entre enero y ${ultimo}` };
}

function alEmpezarEnElAnio(mes: number, dia: number, hay: ResultadosDeLaApertura): AvisoDeResultados | null {
  if (hay.hayVentasOGastos) return null;
  const antes = antesDeEmpezar(mes);
  if (hay.hayResultadoDelEjercicio)
    return {
      codigo: 'apertura_resultado_en_una_cifra',
      mensaje:
        `La apertura trae la ganancia ${antes.de} en una sola cifra. Agregue el detalle de ventas y gastos: la ` +
        'declaración anual lo necesita.',
    };
  return {
    codigo: 'apertura_sin_resultados',
    mensaje:
      `La contabilidad empieza el ${dia} de ${MESES[mes - 1]} y la apertura no trae ventas ni gastos ${antes.de}. ` +
      `Si la empresa ya trabajaba ${antes.en}, agréguelos: sin ellos, la ganancia del año saldrá incompleta. Si ` +
      'empezó a trabajar ese día, no haga nada.',
  };
}

/**
 * Lo que conviene revisar en la apertura según el día en que empieza la contabilidad (cierre anual §8.1): a mitad de año
 * hacen falta las ventas y gastos ya hechos; el 1 de enero sobran.
 */
export function avisoDeResultados(fechaDeInicio: string, hay: ResultadosDeLaApertura): AvisoDeResultados | null {
  const [, mes, dia] = fechaDeInicio.split('-').map(Number) as [number, number, number];
  if (mes > 1 || dia > 1) return alEmpezarEnElAnio(mes, dia, hay);
  return alEmpezarEl1DeEnero(hay);
}

/** El 1 de enero todo resultado es de años anteriores. */
function alEmpezarEl1DeEnero(hay: ResultadosDeLaApertura): AvisoDeResultados | null {
  if (!hay.hayVentasOGastos) return gananciaSinAcumular(hay);
  return {
    codigo: 'apertura_con_resultados_del_anio_anterior',
    mensaje:
      'Esas ventas y gastos son del año anterior. Lo normal es cargarlos ya sumados a Capital o a Resultados ' +
      'acumulados.',
  };
}

/** Hasta el primer cierre, el balance la mostraría como del año (CA-4). */
function gananciaSinAcumular(hay: ResultadosDeLaApertura): AvisoDeResultados | null {
  if (!hay.hayResultadoDelEjercicio) return null;
  return {
    codigo: 'apertura_con_ganancia_del_anio_anterior',
    mensaje:
      'La apertura trae una cifra en «Resultado del ejercicio». El 1 de enero esa ganancia es del año anterior: ' +
      'cárguela en Resultados acumulados o en Capital.',
  };
}
