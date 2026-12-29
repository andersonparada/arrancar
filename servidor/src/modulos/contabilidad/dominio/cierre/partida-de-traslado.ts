import { compararCodigos } from '../reportes/seleccion-de-cuentas.js';
import type { DestinoDelResultado } from './destino-del-resultado.js';
import { conImporte, lineaDe, lineaQueSalda, type LineaCalculada, type PartidaCalculada } from './partida-calculada.js';
import type { SaldoPorSaldar } from './partida-de-cierre.js';
import { situacionDeRetiros, type CuentaDeRetiros } from './retiros-del-ejercicio.js';

export interface DatosDelTraslado {
  ejercicio: number;
  /** El primer día abierto desde el 1 de enero siguiente. */
  fecha: string;
  /** Nulo si la empresa no tiene datos fiscales. */
  tipoDePersona: 'individual' | 'juridica' | null;
  /**
   * Todas las cuentas del rubro «Resultado del ejercicio». Su saldo, como el de los retiros, es el del 31 de diciembre
   * más lo que hicieron después los traslados de años anteriores: sin eso, un año cerrado tarde se trasladaría dos veces.
   */
  resultadoDelEjercicio: readonly SaldoPorSaldar[];
  resultadosAcumuladosId: string;
  /** La cuenta enlazada al capital del propietario; nula si no está enlazada. */
  capitalId: string | null;
  retiros: CuentaDeRetiros | null;
  /** Lo que el cierre llevó a acumulados por años anteriores (la utilidad es positiva). */
  deEjerciciosAnterioresCentavos: number;
}

export interface TrasladoCalculado {
  destino: DestinoDelResultado;
  retirosTrasladadosCentavos: number;
  /** Nula si no había nada que trasladar. */
  partida: PartidaCalculada | null;
}

/** Lo que se salda y la cuenta que recibe el neto. */
function reparto(datos: DatosDelTraslado) {
  const resultado = [...datos.resultadoDelEjercicio].sort((a, b) => compararCodigos(a.codigo, b.codigo));
  const { capitalId, retiros, resultadosAcumuladosId } = datos;
  if (datos.tipoDePersona !== 'individual' || capitalId === null) {
    return { destino: 'resultados_acumulados' as const, hacia: resultadosAcumuladosId, saldar: resultado, retirado: 0 };
  }
  const retirado = retiros && situacionDeRetiros(retiros, capitalId) === 'se_traslada' ? retiros.saldo : 0;
  const saldar = [
    ...resultado,
    { cuentaId: resultadosAcumuladosId, saldo: -datos.deEjerciciosAnterioresCentavos },
    ...(retiros && retirado > 0 ? [{ cuentaId: retiros.cuentaId, saldo: retirado }] : []),
  ];
  return { destino: 'capital' as const, hacia: capitalId, saldar, retirado };
}

/**
 * La partida que lleva el resultado del año a Capital (individual con la cuenta enlazada, junto con sus retiros y lo que
 * venía de años anteriores) o a Resultados acumulados (§5.2), en una sola línea neta.
 */
export function armarTraslado(datos: DatosDelTraslado): TrasladoCalculado {
  const { destino, hacia, saldar, retirado } = reparto(datos);
  const neto = saldar.reduce((suma, { saldo }) => suma + saldo, 0);
  const lineas: LineaCalculada[] = conImporte([
    ...saldar.map(({ cuentaId, saldo }) => lineaQueSalda(cuentaId, saldo)),
    lineaDe(hacia, neto),
  ]);
  const partida: PartidaCalculada | null =
    lineas.length === 0
      ? null
      : {
          tipo: 'traslado',
          fecha: datos.fecha,
          glosa: `Traslado del resultado del ejercicio ${datos.ejercicio}`,
          lineas,
        };
  return { destino, retirosTrasladadosCentavos: retirado, partida };
}
