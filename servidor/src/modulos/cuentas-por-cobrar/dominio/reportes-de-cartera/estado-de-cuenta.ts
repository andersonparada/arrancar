import { esDeLaClase, sumar, type ClaseDeCartera, type FiltroDeClase } from './cartera-al-corte.js';

export const CONCEPTOS_DEL_ESTADO = [
  'documento',
  'nota',
  'sustitucion',
  'cobro',
  'retencion',
  'devolucion',
  'ajuste',
  'castigo',
  'recuperacion',
] as const;
export type ConceptoDelEstado = (typeof CONCEPTOS_DEL_ESTADO)[number];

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
}

/** Quita los pares hecho y anulación completos dentro del rango: suman cero. */
function sinParesDelRango(hechos: readonly HechoDelCliente[]): HechoDelCliente[] {
  const originales = new Set(hechos.filter((h) => !h.esAnulacion).map((h) => h.llave));
  const pares = new Set(hechos.filter((h) => h.esAnulacion && originales.has(h.llave)).map((h) => h.llave));
  return hechos.filter((h) => !pares.has(h.llave));
}

/** El orden de lectura: por fecha; el mismo día, el hecho antes que su anulación y los conceptos en el orden de arriba. */
const porFecha = (a: HechoDelCliente, b: HechoDelCliente): number =>
  a.fecha.localeCompare(b.fecha) ||
  Number(a.esAnulacion) - Number(b.esAnulacion) ||
  CONCEPTOS_DEL_ESTADO.indexOf(a.concepto) - CONCEPTOS_DEL_ESTADO.indexOf(b.concepto) ||
  a.documento.localeCompare(b.documento, 'es');

function conSaldoCorrido(hechos: readonly HechoDelCliente[], saldoAnterior: number): LineaDelEstado[] {
  let saldoCentavos = saldoAnterior;
  return hechos.map(({ llave: _llave, montoCentavos, ...hecho }) => {
    saldoCentavos += montoCentavos;
    const cargoCentavos = Math.max(montoCentavos, 0);
    return { ...hecho, cargoCentavos, abonoCentavos: Math.max(-montoCentavos, 0), saldoCentavos };
  });
}

/**
 * El estado de cuenta de un cliente (§14.2): saldo anterior y movimientos con saldo corrido. El saldo final es el
 * mismo que dan los saldos a la fecha `hasta`. Con filtro de clase dice cuánto quedó fuera.
 */
export function armarEstadoDeCuenta(todos: readonly HechoDelCliente[], opciones: OpcionesDelEstado) {
  const { desde, hasta, clase, mostrarAnulados } = opciones;
  const hastaLaFecha = todos.filter((hecho) => hecho.fecha <= hasta);
  const hechos = hastaLaFecha.filter((hecho) => esDeLaClase(clase, hecho.clase));
  const saldoAnteriorCentavos = sumar(
    hechos.filter((hecho) => hecho.fecha < desde),
    (hecho) => hecho.montoCentavos,
  );
  const delRango = hechos.filter((hecho) => hecho.fecha >= desde).sort(porFecha);
  const visibles = mostrarAnulados ? delRango : sinParesDelRango(delRango);
  const lineas = conSaldoCorrido(visibles, saldoAnteriorCentavos);
  return {
    lineas,
    saldoAnteriorCentavos,
    cargosCentavos: sumar(lineas, (l) => l.cargoCentavos),
    abonosCentavos: sumar(lineas, (l) => l.abonoCentavos),
    saldoFinalCentavos: saldoAnteriorCentavos + sumar(delRango, (h) => h.montoCentavos),
    excluidoCentavos: sumar(
      hastaLaFecha.filter((hecho) => !esDeLaClase(clase, hecho.clase)),
      (hecho) => hecho.montoCentavos,
    ),
  };
}
