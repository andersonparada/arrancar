import { esDeLaClase, sumar, type ClaseDeCartera, type FiltroDeClase } from './cartera-al-corte.js';

export const CONCEPTOS_DEL_ESTADO = [
  'documento',
  'nota',
  'sustitucion',
  'cobro',
  'apertura',
  'compensacion',
  'rechazo',
  'retencion',
  'cruce',
  'traslado',
  'devolucion',
  'ajuste',
  'castigo',
  'recuperacion',
] as const;
export type ConceptoDelEstado = (typeof CONCEPTOS_DEL_ESTADO)[number];

/**
 * El par de renglones que pasa dinero de una clase a otra: el recibo o la nota sale una vez, completo, con su clase, y
 * si paga un documento de la otra, un renglón sube el saldo de donde sale y otro baja el de donde entra.
 */
export const esParEntreClases = ({ concepto }: { concepto: ConceptoDelEstado }): boolean =>
  concepto === 'cruce' || concepto === 'traslado';

/** Un hecho que mueve lo que el cliente debe: positivo lo sube, negativo lo baja. */
export interface HechoDelCliente {
  /** Junta un hecho con su anulación. */
  llave: string;
  fecha: string;
  concepto: ConceptoDelEstado;
  documento: string;
  clase: ClaseDeCartera;
  montoCentavos: number;
  /** La fila que deshace el hecho, con la fecha en que se anuló o rechazó. */
  esAnulacion: boolean;
}

export interface LineaDelEstado extends Omit<HechoDelCliente, 'llave' | 'montoCentavos'> {
  cargoCentavos: number;
  abonoCentavos: number;
  saldoCentavos: number;
}

export interface OpcionesDelEstado {
  desde: string;
  hasta: string;
  clase: FiltroDeClase;
  mostrarAnulados: boolean;
  /** Con «Todas» los pares suman cero y no salen; Excel sí los pide, para que la columna «Clase» sume bien. */
  conPares?: boolean;
}

/** Quita los pares hecho y anulación completos dentro del rango: suman cero. */
function sinAnuladosDelRango(hechos: readonly HechoDelCliente[]): HechoDelCliente[] {
  const originales = new Set(hechos.filter((h) => !h.esAnulacion).map((h) => h.llave));
  const anulados = new Set(hechos.filter((h) => h.esAnulacion && originales.has(h.llave)).map((h) => h.llave));
  return hechos.filter((h) => !anulados.has(h.llave));
}

/** El orden de lectura: por fecha; el mismo día, el hecho antes que su anulación y los conceptos en el orden de arriba. */
const porFecha = (a: HechoDelCliente, b: HechoDelCliente): number =>
  a.fecha.localeCompare(b.fecha) ||
  Number(a.esAnulacion) - Number(b.esAnulacion) ||
  CONCEPTOS_DEL_ESTADO.indexOf(a.concepto) - CONCEPTOS_DEL_ESTADO.indexOf(b.concepto) ||
  a.documento.localeCompare(b.documento, 'es') ||
  b.montoCentavos - a.montoCentavos;

function conSaldoCorrido(hechos: readonly HechoDelCliente[], saldoAnterior: number): LineaDelEstado[] {
  let saldoCentavos = saldoAnterior;
  return hechos.map(({ llave: _llave, montoCentavos, ...hecho }) => {
    saldoCentavos += montoCentavos;
    const cargoCentavos = Math.max(montoCentavos, 0);
    return { ...hecho, cargoCentavos, abonoCentavos: Math.max(-montoCentavos, 0), saldoCentavos };
  });
}

const sumaDe = (hechos: readonly HechoDelCliente[]): number => sumar(hechos, (hecho) => hecho.montoCentavos);

/** El saldo por clase, solo si el cliente tiene movimientos de las dos. */
function saldoPorClase(hechos: readonly HechoDelCliente[]) {
  const formales = hechos.filter((hecho) => hecho.clase === 'formal');
  const deControl = hechos.filter((hecho) => hecho.clase === 'control');
  if (!formales.length || !deControl.length) return null;
  return { formalCentavos: sumaDe(formales), controlCentavos: sumaDe(deControl) };
}

function lineasDelRango(delRango: HechoDelCliente[], saldoAnterior: number, opciones: OpcionesDelEstado) {
  const { clase, mostrarAnulados, conPares } = opciones;
  const sinPares = clase === 'todas' && !conPares;
  const visibles = mostrarAnulados ? delRango : sinAnuladosDelRango(delRango);
  const lineas = conSaldoCorrido(
    visibles.filter((hecho) => !sinPares || !esParEntreClases(hecho)),
    saldoAnterior,
  );
  // Con «Todas» el par no es cargo ni abono: no es dinero nuevo.
  const queSuman = clase === 'todas' ? lineas.filter((linea) => !esParEntreClases(linea)) : lineas;
  return {
    lineas,
    cargosCentavos: sumar(queSuman, (l) => l.cargoCentavos),
    abonosCentavos: sumar(queSuman, (l) => l.abonoCentavos),
  };
}

/**
 * El estado de cuenta de un cliente (§14.2): saldo anterior y movimientos con saldo corrido. En cada clase y a cualquier
 * fecha, el saldo final es el neto de los saldos por cliente, y formal más control es «Todas».
 */
export function armarEstadoDeCuenta(todos: readonly HechoDelCliente[], opciones: OpcionesDelEstado) {
  const { desde, hasta, clase } = opciones;
  const hastaLaFecha = todos.filter((hecho) => hecho.fecha <= hasta);
  const hechos = hastaLaFecha.filter((hecho) => esDeLaClase(clase, hecho.clase));
  const saldoAnteriorCentavos = sumaDe(hechos.filter((hecho) => hecho.fecha < desde));
  const delRango = hechos.filter((hecho) => hecho.fecha >= desde).sort(porFecha);
  const fuera = hastaLaFecha.filter((hecho) => !esDeLaClase(clase, hecho.clase));
  return {
    ...lineasDelRango(delRango, saldoAnteriorCentavos, opciones),
    saldoAnteriorCentavos,
    saldoFinalCentavos: saldoAnteriorCentavos + sumaDe(delRango),
    saldoPorClase: clase === 'todas' ? saldoPorClase(hastaLaFecha) : null,
    excluidoCentavos: clase === 'todas' ? null : sumaDe(fuera),
  };
}
