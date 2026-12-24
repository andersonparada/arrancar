import { diasEntre } from '../vencimiento.js';
import {
  cobradoDeMas,
  devueltoDeCheques,
  esCargoPorCobrar,
  porClienteYClase,
  saldoAFavor,
  sumar,
  type CarteraAlCorte,
  type ClaseDeCartera,
  type ClienteDeCartera,
  type DocumentoAlCorte,
} from './cartera-al-corte.js';
import { podriaEstarPrescrita } from './prescripcion.js';

export const BASES_DE_ANTIGUEDAD = ['vencimiento', 'emision'] as const;
export type BaseDeAntiguedad = (typeof BASES_DE_ANTIGUEDAD)[number];

export interface OpcionesDeAntiguedad {
  corte: string;
  /** Los límites en días de cada tramo, de la configuración (`[30, 60, 90]`). */
  tramos: readonly number[];
  por: BaseDeAntiguedad;
  aniosDeAviso: number;
}

export interface FilaDeAntiguedad extends ClienteDeCartera {
  clase: ClaseDeCartera;
  porTramoCentavos: number[];
  totalCentavos: number;
  aFavorCentavos: number;
  devueltoDeChequesCentavos: number;
  documentosQuePodrianEstarPrescritos: number;
  montoQuePodriaEstarPrescritoCentavos: number;
}

const ordenados = (tramos: readonly number[]): number[] => [...new Set(tramos)].sort((a, b) => a - b);

/** Los nombres de los tramos; por vencimiento el primero es lo que todavía no vence. */
export function titulosDeTramos(tramos: readonly number[], por: BaseDeAntiguedad): string[] {
  const limites = ordenados(tramos);
  const inicios = [por === 'vencimiento' ? 1 : 0, ...limites.map((limite) => limite + 1)];
  // Por emisión el título lo dice: esos días no indican que la deuda esté vencida.
  const de = por === 'vencimiento' ? 'días' : 'días de emitido';
  const titulos = limites.map((limite, i) => `${inicios[i]} a ${limite} ${de}`);
  const ultimo = `Más de ${limites.at(-1)} ${de}`;
  return por === 'vencimiento' ? ['Sin vencer', ...titulos, ultimo] : [...titulos, ultimo];
}

/** En qué tramo cae un cargo según sus días de atraso (o de emitido) al corte. */
export function tramoDe(cargo: DocumentoAlCorte, { corte, tramos, por }: OpcionesDeAntiguedad): number {
  const desde = por === 'vencimiento' ? (cargo.vencimiento ?? cargo.fechaEmision) : cargo.fechaEmision;
  const dias = diasEntre(desde, corte);
  if (por === 'vencimiento' && dias <= 0) return 0;
  const limites = ordenados(tramos);
  const posicion = limites.findIndex((limite) => dias <= limite);
  const indice = posicion === -1 ? limites.length : posicion;
  return por === 'vencimiento' ? indice + 1 : indice;
}

function filaDe(grupo: ReturnType<typeof porClienteYClase>[number], opciones: OpcionesDeAntiguedad): FilaDeAntiguedad {
  const { clienteId, clienteNombre, nit, clase, documentos } = grupo;
  const cargos = documentos.filter(esCargoPorCobrar);
  const porTramoCentavos = titulosDeTramos(opciones.tramos, opciones.por).map((_, tramo) =>
    sumar(cargos, (cargo) => (tramoDe(cargo, opciones) === tramo ? cargo.saldoCentavos : 0)),
  );
  const prescritos = cargos.filter((cargo) =>
    podriaEstarPrescrita({ ...cargo, corte: opciones.corte, anios: opciones.aniosDeAviso }),
  );
  return {
    ...{ clienteId, clienteNombre, nit, clase, porTramoCentavos },
    totalCentavos: sumar(cargos, ({ saldoCentavos }) => saldoCentavos),
    aFavorCentavos: saldoAFavor(grupo),
    devueltoDeChequesCentavos: devueltoDeCheques(documentos),
    documentosQuePodrianEstarPrescritos: prescritos.length,
    montoQuePodriaEstarPrescritoCentavos: sumar(prescritos, ({ saldoCentavos }) => saldoCentavos),
  };
}

/** Antigüedad de saldos por cliente y clase (§14.2 de cartera), con lo que tiene a favor aparte, sin compensarlo. */
export function armarAntiguedad(cartera: CarteraAlCorte, opciones: OpcionesDeAntiguedad) {
  const filas = porClienteYClase(cartera).map((grupo) => filaDe(grupo, opciones));
  const tramos = titulosDeTramos(opciones.tramos, opciones.por);
  return {
    tramos,
    filas,
    cobradoDeMas: cobradoDeMas(cartera),
    totales: {
      porTramoCentavos: tramos.map((_, i) => sumar(filas, (fila) => fila.porTramoCentavos[i]!)),
      totalCentavos: sumar(filas, (fila) => fila.totalCentavos),
      aFavorCentavos: sumar(filas, (fila) => fila.aFavorCentavos),
      devueltoDeChequesCentavos: sumar(filas, (fila) => fila.devueltoDeChequesCentavos),
      montoQuePodriaEstarPrescritoCentavos: sumar(filas, (fila) => fila.montoQuePodriaEstarPrescritoCentavos),
    },
  };
}
