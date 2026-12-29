import { compararCodigos } from '../reportes/seleccion-de-cuentas.js';
import { conImporte, lineaDe, lineaQueSalda, type PartidaCalculada } from './partida-calculada.js';

export interface SaldoPorSaldar {
  cuentaId: string;
  codigo: string;
  /** Debe − Haber, en centavos. */
  saldo: number;
}

export interface DatosDelCierreDeResultados {
  ejercicio: number;
  /** Las cuentas de resultados con su saldo al 31 de diciembre. */
  resultados: readonly SaldoPorSaldar[];
  /** Lo ganado en el ejercicio (la utilidad es positiva); el resto de los saldos es de ejercicios anteriores. */
  delEjercicioCentavos: number;
  resultadoDelEjercicioId: string;
  resultadosAcumuladosId: string;
}

export interface CierreCalculado {
  /** La utilidad que viene de ejercicios anteriores sin cerrar (positiva), y va directo a acumulados. */
  deEjerciciosAnterioresCentavos: number;
  /** Nula si ninguna cuenta de resultados tiene saldo. */
  partida: PartidaCalculada | null;
}

/**
 * La partida que deja en cero las cuentas de resultados (§5.1): una línea por cuenta con saldo, en orden de código, y la
 * contrapartida en «Resultado del ejercicio» (lo del año) y en «Resultados acumulados» (lo de años anteriores).
 */
export function armarCierreDeResultados(datos: DatosDelCierreDeResultados): CierreCalculado {
  const conSaldo = datos.resultados
    .filter(({ saldo }) => saldo !== 0)
    .sort((a, b) => compararCodigos(a.codigo, b.codigo));
  const utilidad = 0 - conSaldo.reduce((suma, { saldo }) => suma + saldo, 0);
  if (conSaldo.length === 0) return { deEjerciciosAnterioresCentavos: 0, partida: null };
  const deAnteriores = utilidad - datos.delEjercicioCentavos;
  const lineas = conImporte([
    ...conSaldo.map(({ cuentaId, saldo }) => lineaQueSalda(cuentaId, saldo)),
    lineaDe(datos.resultadoDelEjercicioId, -datos.delEjercicioCentavos),
    lineaDe(datos.resultadosAcumuladosId, -deAnteriores),
  ]);
  return {
    deEjerciciosAnterioresCentavos: deAnteriores,
    partida: {
      tipo: 'cierre',
      fecha: `${datos.ejercicio}-12-31`,
      glosa: `Cierre del ejercicio ${datos.ejercicio}`,
      lineas,
    },
  };
}
