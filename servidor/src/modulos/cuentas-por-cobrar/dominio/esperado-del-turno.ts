/** Qué clase de medio es: el efectivo y los cheques entran a la caja; lo demás se declara aparte (§5.2). */
export type ClaseDeMedio = 'efectivo' | 'cheque' | 'otro';

export type TipoDeMovimientoDeCaja =
  'ingreso' | 'gasto' | 'compra_de_inventario' | 'retiro' | 'deposito' | 'traslado' | 'abono_de_cartera' | 'devolucion';

/** Lo que suma o resta un grupo de operaciones vigentes del turno (los pagos de ventas y los movimientos de caja). */
export interface PartidaDelTurno {
  origen: 'pago_de_venta' | TipoDeMovimientoDeCaja;
  medioId: string;
  clase: ClaseDeMedio;
  montoEnCentavos: number;
}

/** Lo que debe haber en la caja y lo que se espera de cada medio que no es efectivo. */
export interface EsperadoDelTurno {
  efectivoEnCentavos: number;
  chequesEnCentavos: number;
  otrosMedios: { medioId: string; esperadoEnCentavos: number }[];
}

/** Los orígenes que dejan dinero en la caja; todos los demás lo sacan (depósitos y traslados desde que salen). */
const ENTRAN: readonly PartidaDelTurno['origen'][] = ['pago_de_venta', 'ingreso', 'abono_de_cartera'];

const firmado = ({ origen, montoEnCentavos }: PartidaDelTurno): number =>
  ENTRAN.includes(origen) ? montoEnCentavos : -montoEnCentavos;

function sumarOtrosMedios(partidas: readonly PartidaDelTurno[]): EsperadoDelTurno['otrosMedios'] {
  const porMedio = new Map<string, number>();
  for (const partida of partidas.filter(({ clase }) => clase === 'otro')) {
    porMedio.set(partida.medioId, (porMedio.get(partida.medioId) ?? 0) + firmado(partida));
  }
  return [...porMedio].map(([medioId, esperadoEnCentavos]) => ({ medioId, esperadoEnCentavos }));
}

/**
 * La ecuación del turno (§5.2): el fondo, más lo que entra, menos lo que sale. Los cheques van aparte del efectivo y
 * no llevan fondo. Los pagos de venta ya vienen netos del vuelto.
 */
export function esperadoDelTurno(
  fondoInicialEnCentavos: number,
  partidas: readonly PartidaDelTurno[],
): EsperadoDelTurno {
  const sumaDe = (clase: ClaseDeMedio) =>
    partidas.filter((partida) => partida.clase === clase).reduce((suma, partida) => suma + firmado(partida), 0);
  return {
    efectivoEnCentavos: fondoInicialEnCentavos + sumaDe('efectivo'),
    chequesEnCentavos: sumaDe('cheque'),
    otrosMedios: sumarOtrosMedios(partidas),
  };
}
