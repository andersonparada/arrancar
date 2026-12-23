import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { MONEDA_BASE } from '../../../../core/monedas/dominio/moneda.js';
import { aCentavos, deCentavos } from '../../../dominio/centavos.js';
import { diasDeAntiguedad, fechaDeCorteDeCheques } from '../../../dominio/cheques-en-circulacion.js';
import type {
  ChequeEnCirculacionDto,
  FiltroDeChequesCaducos,
  ReporteDeChequesCaducosDto,
  TotalDeChequesDeUnaMonedaDto,
} from '../../dto/cheque-en-circulacion.dto.js';
import type {
  ChequeEnCirculacionCrudo,
  ConsultasDeChequesEnCirculacion,
} from '../../puertos/consultas-de-cheques-en-circulacion.js';
import type { LigasDeMovimientos, LigasDeUnMovimiento } from '../../puertos/ligas-de-movimientos.js';
import type { PoliticaDeVencimientoDeCheques } from '../../puertos/politica-de-vencimiento-de-cheques.js';

export interface DependenciasDelReporteDeChequesCaducos {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeChequesEnCirculacion;
  politicaDeVencimiento: PoliticaDeVencimientoDeCheques;
  reloj: Reloj;
  ligas: LigasDeMovimientos;
}

const conLoCalculado =
  (hoy: string, ligadas: ReadonlyMap<string, LigasDeUnMovimiento>) =>
  (cheque: ChequeEnCirculacionCrudo): ChequeEnCirculacionDto => {
    const suyas = ligadas.get(cheque.movimientoId);
    return {
      ...cheque,
      diasDeAntiguedad: diasDeAntiguedad(cheque.fecha, hoy),
      origen: origenDe(cheque),
      puedeAnular: !suyas?.impide.includes('anular'),
      ligas: suyas?.ligas ?? [],
    };
  };

/** La carga inicial manda sobre el módulo que después la ligó: ese no emitió el cheque. El posfechado cuenta como los demás. */
function origenDe({ parteDeApertura, moduloDeOrigen }: ChequeEnCirculacionCrudo): string {
  if (parteDeApertura !== null && parteDeApertura !== 'cheque_posfechado') return 'apertura';
  return moduloDeOrigen?.replaceAll('-', '_') ?? 'suelto';
}

function armarReporte(
  { mesesDeAntiguedad, fechaDeCorte }: { mesesDeAntiguedad: number; fechaDeCorte: string },
  cheques: ChequeEnCirculacionDto[],
): ReporteDeChequesCaducosDto {
  const centavos = cheques.reduce((suma, { montoEnQuetzales }) => suma + aCentavos(montoEnQuetzales), 0);
  return {
    mesesDeAntiguedad,
    fechaDeCorte,
    totalDeCheques: cheques.length,
    montoTotal: deCentavos(centavos),
    porMoneda: totalesPorMoneda(cheques),
    cheques,
  };
}

/** Cantidad y monto de cada moneda, en esa moneda; los quetzales primero y luego por código. */
function totalesPorMoneda(cheques: ChequeEnCirculacionDto[]): TotalDeChequesDeUnaMonedaDto[] {
  const sumas = new Map<string, { cantidad: number; centavos: number }>();
  for (const { moneda, monto } of cheques) {
    const actual = sumas.get(moneda) ?? { cantidad: 0, centavos: 0 };
    sumas.set(moneda, { cantidad: actual.cantidad + 1, centavos: actual.centavos + aCentavos(monto) });
  }
  return [...sumas]
    .sort(([a], [b]) => Number(b === MONEDA_BASE) - Number(a === MONEDA_BASE) || a.localeCompare(b))
    .map(([moneda, { cantidad, centavos }]) => ({ moneda, cantidad, monto: deCentavos(centavos) }));
}

/**
 * Los cheques emitidos que el banco no ha cobrado y ya tienen más meses que el plazo (la variable de la
 * empresa, 7 por omisión, o el filtro). Nunca entran los cheques disponibles (no tienen movimiento), los
 * cobrados, los anulados ni los revertidos. Los de la carga inicial salen con origen `apertura` (anularlos siempre crea su inverso).
 */
export class ReporteDeChequesCaducos {
  constructor(private readonly dependencias: DependenciasDelReporteDeChequesCaducos) {}

  ejecutar(operador: Operador, filtro: FiltroDeChequesCaducos = {}): Promise<ReporteDeChequesCaducosDto> {
    const { unidadDeTrabajo, consultas, politicaDeVencimiento, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const mesesDeAntiguedad = filtro.meses ?? (await politicaDeVencimiento.mesesDeVencimiento(operador));
      const fechaDeHoy = await reloj.hoy(operador);
      const fechaDeCorte = fechaDeCorteDeCheques(fechaDeHoy, mesesDeAntiguedad);
      const { cuentaBancariaId, beneficiario } = filtro;
      const crudos = await consultas.listar({ fechaDeCorte, cuentaBancariaId, beneficiario });
      const ligadas = await this.dependencias.ligas.de(
        crudos.map(({ movimientoId: id, moduloDeOrigen }) => ({ id, moduloDeOrigen, marcadaParaModulo: null })),
      );
      return armarReporte({ mesesDeAntiguedad, fechaDeCorte }, crudos.map(conLoCalculado(fechaDeHoy, ligadas)));
    });
  }
}
