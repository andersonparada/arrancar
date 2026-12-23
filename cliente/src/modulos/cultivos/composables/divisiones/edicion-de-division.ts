import { numeroONulo, textoDeEdicion, textoONulo, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Ciclo } from '../../servicios/ciclos.api';
import type { DatosDeDivision, DatosDeParcelaQuePasa } from '../../servicios/divisiones.api';
import {
  aCentesimasDeM2,
  SuperficieNoConvertible,
  textoACentesimas,
  type FactoresDeSuperficie,
  type UnidadDeSuperficie,
} from '../superficie/edicion-de-superficie';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import { hoyEnIso } from '../siembra/fechas';

/** Una parcela del ciclo de origen y lo que se escribe de ella: cuánto pasa al ciclo nuevo (vacío, nada). */
export interface ParcelaQuePasa {
  parcelaId: string;
  codigo: string;
  nombre: string;
  /** Los m² que tiene hoy en el origen, como los manda el servidor. */
  areaM2: string;
  cifra: string | number;
  unidad: UnidadDeSuperficie;
  varasPorLadoDeCuerda: string | number | null;
}

/** Lo que muestra cada campo de la ventana de dividir el ciclo. */
export interface EdicionDeDivision {
  abierta: boolean;
  fecha: string;
  codigo: string;
  nombre: string;
  destinoId: string | null;
  parcelas: ParcelaQuePasa[];
  produccionEsperada: string | number;
  produccionEsperadaDelOrigen: string | number;
  observaciones: string;
  /** Después de dividir, el ciclo nuevo recibe lo que se rebajó al presupuesto del origen (que se rebaja siempre). */
  copiarPresupuesto: boolean;
}

const LARGO_DEL_CODIGO = 20;

/** El código propuesto para el ciclo nuevo: el del origen con un sufijo; vacío si no cabría. */
export function codigoSugerido(codigoDelOrigen: string): string {
  const propuesto = `${codigoDelOrigen}-B`;
  return propuesto.length <= LARGO_DEL_CODIGO ? propuesto : '';
}

/** La ventana de dividir, cerrada y sin nada escrito. */
export const divisionCerrada = (): EdicionDeDivision => ({
  abierta: false,
  fecha: '',
  codigo: '',
  nombre: '',
  destinoId: null,
  parcelas: [],
  produccionEsperada: '',
  produccionEsperadaDelOrigen: '',
  observaciones: '',
  copiarPresupuesto: true,
});

/** La ventana abierta para dividir `ciclo`: hoy, un código y un nombre propuestos y las parcelas del origen sin tocar. */
export function divisionNueva(ciclo: Ciclo, ajustes: AjustesDeSuperficie, hoy = hoyEnIso()): EdicionDeDivision {
  return {
    ...divisionCerrada(),
    abierta: true,
    fecha: hoy,
    codigo: codigoSugerido(ciclo.codigo),
    nombre: `${ciclo.nombre} (parte 2)`.slice(0, 120),
    destinoId: null,
    parcelas: ciclo.parcelas.map((parcela) => ({
      parcelaId: parcela.parcelaId,
      codigo: parcela.parcelaCodigo,
      nombre: parcela.parcelaNombre,
      areaM2: parcela.areaSembradaM2,
      cifra: '',
      unidad: ajustes.unidadParaMostrar,
      varasPorLadoDeCuerda: ajustes.unidadParaMostrar === 'cuerda' ? ajustes.varasPorLadoDeCuerda : null,
    })),
  };
}

/** «Pasa entera»: toda el área que la parcela tiene en el origen, en m² (así no hay redondeo de por medio). */
export const pasarEntera = (parcela: ParcelaQuePasa): ParcelaQuePasa => ({
  ...parcela,
  cifra: parcela.areaM2,
  unidad: 'm2',
  varasPorLadoDeCuerda: null,
});

const pasaAlgo = (parcela: ParcelaQuePasa): boolean => textoONulo(parcela.cifra) !== null;

const aParcelaQuePasa = (parcela: ParcelaQuePasa): DatosDeParcelaQuePasa => ({
  parcelaId: parcela.parcelaId,
  cantidad: textoDeEdicion(parcela.cifra).trim(),
  unidad: parcela.unidad,
  varasPorLadoDeCuerda: parcela.unidad === 'cuerda' ? numeroONulo(parcela.varasPorLadoDeCuerda) : null,
});

/** El índice en pantalla de cada parcela que se manda, en el orden en que se manda (el servidor numera con ese orden). */
export const indicesQueSeEnvian = (edicion: EdicionDeDivision): number[] =>
  edicion.parcelas.flatMap((parcela, indice) => (pasaAlgo(parcela) ? [indice] : []));

/** Lo que se manda al dividir: solo las parcelas de las que se escribió una cifra; la copia del presupuesto, si puede. */
export const datosDeDivision = (edicion: EdicionDeDivision, puedeCopiar = true): DatosDeDivision => ({
  fecha: edicion.fecha,
  codigo: edicion.codigo.trim(),
  nombre: edicion.nombre.trim(),
  destinoId: edicion.destinoId,
  parcelas: edicion.parcelas.filter(pasaAlgo).map(aParcelaQuePasa),
  produccionEsperada: textoONulo(edicion.produccionEsperada),
  produccionEsperadaDelOrigen: textoONulo(edicion.produccionEsperadaDelOrigen),
  observaciones: textoONulo(edicion.observaciones),
  copiarPresupuesto: edicion.copiarPresupuesto && puedeCopiar,
});

/** El destino se exige solo donde aplica: el cultivo tiene productos ligados a uno, o el ciclo de origen ya lo tiene. */
export const exigeDestino = (ciclo: Ciclo | null, cultivosConDestino: readonly string[]): boolean =>
  ciclo !== null && (Boolean(ciclo.destinoId) || cultivosConDestino.includes(ciclo.cultivoId));

/** Cuando se exige, la opción vacía dice «Elija el destino». */
export const opcionesDeDestinoDelNuevo = (destinos: OpcionDeRegistro[], exigido: boolean): OpcionDeRegistro[] =>
  destinos.map((opcion) => (exigido && opcion.valor === null ? { ...opcion, texto: 'Elija el destino' } : opcion));

/** Lo que falta antes de dividir: el destino, si se exige y hay alguno que elegir. */
export function faltaElDestino(
  destinoId: string | null,
  destinos: OpcionDeRegistro[],
  exigido: boolean,
): Record<string, string> {
  const hayQueElegir = exigido && destinos.some((opcion) => opcion.valor !== null);
  return !destinoId && hayQueElegir ? { destinoId: 'Elija el destino del ciclo nuevo.' } : {};
}

/** Lo que pasa y lo que queda, para decírselo al operador antes de confirmar. */
export interface ResumenDeDivision {
  /** Centésimas de m² que pasan (las parcelas ya convertibles). */
  pasaCentesimas: number;
  /** Centésimas de m² que tiene el origen hoy. */
  totalCentesimas: number;
  /** Parcelas con una cifra que todavía no se puede convertir. */
  pendientes: number;
  /** El porcentaje que pasa con dos decimales (`"40.00"`), o `null` si todavía no pasa nada. */
  porcentaje: string | null;
}

function centesimasQuePasan(parcela: ParcelaQuePasa, factores: FactoresDeSuperficie): number | null {
  try {
    const origen = { unidad: parcela.unidad, varasPorLadoDeCuerda: numeroONulo(parcela.varasPorLadoDeCuerda) };
    return aCentesimasDeM2(textoDeEdicion(parcela.cifra), origen, factores);
  } catch (error) {
    if (error instanceof SuperficieNoConvertible) return null;
    throw error;
  }
}

/** Cuánto del área del origen pasa al ciclo nuevo; solo para mostrar, el servidor hace el reparto. */
export function resumenDeDivision(parcelas: ParcelaQuePasa[], factores: FactoresDeSuperficie): ResumenDeDivision {
  const totalCentesimas = parcelas.reduce((suma, { areaM2 }) => suma + textoACentesimas(areaM2), 0);
  let pasaCentesimas = 0;
  let pendientes = 0;
  for (const parcela of parcelas.filter(pasaAlgo)) {
    const centesimas = centesimasQuePasan(parcela, factores);
    if (centesimas === null) pendientes += 1;
    else pasaCentesimas += centesimas;
  }
  const centesimasDePorcentaje = totalCentesimas > 0 ? Math.round((pasaCentesimas * 10000) / totalCentesimas) : 0;
  const porcentaje = pasaCentesimas > 0 ? (centesimasDePorcentaje / 100).toFixed(2) : null;
  return { pasaCentesimas, totalCentesimas, pendientes, porcentaje };
}
