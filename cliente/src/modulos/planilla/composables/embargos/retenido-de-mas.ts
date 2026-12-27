/** Lo retenido de más a un trabajador, dicho sin lenguaje de juzgado. Los montos y el porqué los mide el servidor. */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CausaDeDevolucion, ImpedimentoDeDevolver, LineaDeMas } from '../../servicios/embargos-de-mas.tipos';

export const NOMBRES_DE_CAUSA: Record<CausaDeDevolucion, string> = {
  sobre_el_limite: 'Se le retuvo más de lo que la ley permite.',
  sobre_lo_ordenado: 'Se le retuvo más de lo que manda la orden (la cuota o el total).',
  fuente_no_embargable: 'Se tomó de la indemnización, el aguinaldo o el Bono 14, y la orden no llega hasta ahí.',
  error_de_registro: 'Se le retuvo por una orden que no era suya o que estaba repetida.',
  tras_el_cese: 'Se le retuvo después de que el juzgado dijo que ya no se retenga.',
};

export const NOMBRES_DE_IMPEDIMENTO: Record<ImpedimentoDeDevolver, string> = {
  sin_levantamiento:
    'Falta anotar la orden del juzgado que dice que ya no se retenga (levantamiento). Regístrela en «Resoluciones».',
  alimentos_posteriores:
    'Llegó una pensión de alimentos que puede tener derecho a este dinero. Pregunte al juzgado qué hacer.',
  por_autorizar: 'Hay un cambio esperando a que otra persona lo autorice. Resuélvalo primero en «Autorizaciones».',
  no_pagar: 'El juzgado mandó no entregar este dinero. Espere sus instrucciones.',
  finiquito_sin_pagar: 'Va en un finiquito que nadie ha cobrado: anule esa planilla y calcúlela de nuevo.',
  sin_medicion: 'El sistema no puede calcular cuánto era lo correcto de este período. Consulte a su abogado.',
  otra_orden:
    'Otra orden de la misma persona pudo haber tomado este dinero, así que se guarda entero. Pida instrucciones al juzgado.',
};

export const NADA_DE_MAS = 'No hay nada retenido de más en esta orden.';

export const YA_PEDIDA =
  'Ya se pidió devolverlo: falta que otra persona lo autorice. Todavía no se le ha devuelto nada.';

export const SI_YA_SE_ENTREGO = [
  'Avise por escrito al juzgado cuánto se entregó de más.',
  'Consulte a su abogado y a su contador antes de pagarle al trabajador con dinero de la empresa.',
  'No lo descuente de las cuotas que siguen: el juzgado tiene que ordenarlo.',
];

const centavos = (texto: string | null): number => aCentavos(texto ?? '0') ?? 0;

const sumar = (lineas: readonly LineaDeMas[], campo: 'devolvible' | 'deMas' | 'entregadoDeMas'): number =>
  lineas.reduce((suma, linea) => suma + centavos(linea[campo]), 0);

export interface GrupoDeCausa {
  causa: CausaDeDevolucion;
  lineas: LineaDeMas[];
  total: string;
}

/** Lo que hoy se puede pedir, junto por causa: cada causa es una solicitud aparte. */
export function gruposPorCausa(lineas: readonly LineaDeMas[]): GrupoDeCausa[] {
  const posibles = lineas.filter(({ devolvible }) => centavos(devolvible) > 0);
  return [...new Set(posibles.map(({ causa }) => causa))].map((causa) => {
    const suyas = posibles.filter((linea) => linea.causa === causa);
    return { causa, lineas: suyas, total: centavosATexto(sumar(suyas, 'devolvible')) };
  });
}

export interface LineaGuardada extends LineaDeMas {
  porQue: string;
}

/** Lo retenido de más que todavía no se puede devolver, con su motivo. */
export const lineasGuardadas = (lineas: readonly LineaDeMas[]): LineaGuardada[] =>
  lineas.flatMap((linea) =>
    linea.impedimento && centavos(linea.deMas) > 0
      ? [{ ...linea, porQue: NOMBRES_DE_IMPEDIMENTO[linea.impedimento] }]
      : [],
  );

export const totalEntregadoDeMas = (lineas: readonly LineaDeMas[]): string =>
  centavosATexto(sumar(lineas, 'entregadoDeMas'));

export const periodoDe = ({ periodoDesde, periodoHasta }: LineaDeMas): string =>
  `Del ${formatearFecha(periodoDesde)} al ${formatearFecha(periodoHasta)}`;

/** «Se le retuvo Q2,500.00; lo correcto eran Q2,100.00.» */
export const cuentasDe = ({ retenido, correcto }: LineaDeMas): string =>
  correcto === null
    ? `Se le retuvo ${formatearMonto(retenido)}.`
    : `Se le retuvo ${formatearMonto(retenido)}; lo correcto eran ${formatearMonto(correcto)}.`;

export interface EdicionDeDeMas {
  causa: CausaDeDevolucion;
  resolucionId: string | null;
  documentoDeRespaldo: string;
  motivo: string;
}

export const pideLevantamiento = (causa: CausaDeDevolucion): boolean => causa === 'tras_el_cese';

/** Con un solo levantamiento ya viene elegido. */
export const edicionDeDeMas = (causa: CausaDeDevolucion, levantamientos: readonly string[]): EdicionDeDeMas => ({
  causa,
  resolucionId: pideLevantamiento(causa) && levantamientos.length === 1 ? levantamientos[0]! : null,
  documentoDeRespaldo: '',
  motivo: '',
});

const fueraDeLargo = (texto: string, minimo: number, maximo: number): boolean => {
  const largo = texto.trim().length;
  return largo < minimo || largo > maximo;
};

export function erroresDeDeMas(edicion: EdicionDeDeMas): Record<string, string> {
  const errores: Record<string, string> = {};
  if (pideLevantamiento(edicion.causa) && !edicion.resolucionId) {
    errores.resolucionId = 'Elija el levantamiento del juzgado.';
  }
  if (fueraDeLargo(edicion.documentoDeRespaldo, 3, 150)) {
    errores.documentoDeRespaldo = 'Escriba qué papel lo demuestra, por ejemplo «Oficio 123 del juzgado».';
  }
  if (fueraDeLargo(edicion.motivo, 10, 300)) errores.motivo = 'Explique qué pasó (de 10 a 300 letras).';
  return errores;
}

export const datosDeDeMas = ({ causa, resolucionId, documentoDeRespaldo, motivo }: EdicionDeDeMas) => ({
  causa,
  resolucionId: pideLevantamiento(causa) ? resolucionId : null,
  documentoDeRespaldo: documentoDeRespaldo.trim(),
  motivo: motivo.trim(),
});

export function resumenDeDeMas({ total, lineas }: GrupoDeCausa, persona: string): string {
  const periodos = lineas.length === 1 ? '1 período' : `${lineas.length} períodos`;
  return `Se pide devolver ${formatearMonto(total)} a ${persona}, de ${periodos}. Todavía no se devuelve nada: primero lo autoriza otra persona y después se registra en «Reintegros» (no puede hacerlo quien autorizó).`;
}
