import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MONEDA_DE_LIBROS } from '../../../dominio/conversion-de-moneda.js';
import {
  clasificarSaldoAFavor,
  totalesDeSaldosAFavor,
  type SaldoAFavorClasificado,
} from '../../../dominio/saldos-a-favor.js';
import { filaDeSaldoAFavorDto, totalesDeSaldosAFavorDto } from '../../dto/dto-de-reportes-de-proveedor.js';
import type { ReporteDeSaldosAFavorDto, SaldosAFavorEnMonedaDto } from '../../dto/reportes-de-proveedor.dto.js';
import { avisosDelCorte, LEYENDAS_DE_SALDOS } from './avisos-de-saldos.js';
import { baseDelCorte } from './base-del-corte.js';
import { avisoDeMonedasSinTipo, EquivalentesAlCorte } from './equivalentes-al-corte.js';
import type { DependenciasDeReportesDeProveedor } from './reporte-de-estado-de-cuenta.js';

/** Los filtros de R4. */
export interface SolicitudDeSaldosAFavor {
  corte?: string;
  proveedorId?: string;
  /** Incluir también las notas que ya no tienen saldo libre. */
  incluirSinSaldo: boolean;
}

/** Lo que la prescripción pide decir siempre (dictamen 7 de `docs/modulos/dictamen-cp5-2026-11-15.md`). */
export const LEYENDAS_DE_PRESCRIPCION = [
  'La prescripción no opera sola: debe alegarse, y se interrumpe con un reconocimiento del proveedor o un pago parcial; Arrancar solo conoce los movimientos registrados aquí.',
  'Un saldo a favor prescrito no es por eso una cuenta incobrable deducible: consulte a su contador.',
];

const deLaMoneda = (filas: readonly SaldoAFavorClasificado[], moneda: string) =>
  filas.filter((fila) => fila.moneda === moneda);

/** Los totales de cada moneda extranjera con notas, con su total en quetzales al tipo del corte. */
async function totalesExtranjeros(
  filas: readonly SaldoAFavorClasificado[],
  equivalentes: EquivalentesAlCorte,
): Promise<SaldosAFavorEnMonedaDto[]> {
  const monedas = [...new Set(filas.map(({ moneda }) => moneda).filter((moneda) => moneda !== MONEDA_DE_LIBROS))];
  const totales: SaldosAFavorEnMonedaDto[] = [];
  for (const moneda of monedas.sort()) {
    const propios = totalesDeSaldosAFavorDto(totalesDeSaldosAFavor(deLaMoneda(filas, moneda)));
    totales.push({
      moneda,
      ...propios,
      conversion: await equivalentes.conversion(moneda),
      totalEnQuetzales: await equivalentes.enQuetzales(moneda, aCentavos(propios.total)),
    });
  }
  return totales;
}

/**
 * R4: las notas de crédito con saldo libre a un corte, con su último movimiento, los años desde entonces y la fecha desde la
 * que podrían estar prescritas (cinco años, Código Civil art. 1508). Las notas de cada moneda se totalizan aparte.
 */
export class ReporteDeSaldosAFavor {
  constructor(private readonly dependencias: DependenciasDeReportesDeProveedor) {}

  ejecutar(operador: Operador, solicitud: SolicitudDeSaldosAFavor): Promise<ReporteDeSaldosAFavorDto> {
    const { unidadDeTrabajo, consultas, consultasDeProveedor, tipos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const base = await baseDelCorte(this.dependencias, operador, { ...solicitud, autorizacion: 'todos' });
      const notas = await consultasDeProveedor.notasConSaldoAlCorte({
        ...base,
        incluirSinSaldo: solicitud.incluirSinSaldo,
      });
      const filas = notas.map((nota) => clasificarSaldoAFavor(nota, base.corte));
      const equivalentes = new EquivalentesAlCorte(tipos, base.corte);
      return {
        corte: base.corte,
        fechaDeInicio: base.fechaDeInicio,
        filas: await equivalentes.conEquivalente(filas.map(filaDeSaldoAFavorDto), (fila) => aCentavos(fila.saldoLibre)),
        ...totalesDeSaldosAFavorDto(totalesDeSaldosAFavor(deLaMoneda(filas, MONEDA_DE_LIBROS))),
        extranjeras: await totalesExtranjeros(filas, equivalentes),
        avisos: [...avisosDelCorte(await consultas.avisosDelCorte(base), base), ...avisoDeMonedasSinTipo(equivalentes)],
        leyendas: [...LEYENDAS_DE_PRESCRIPCION, ...LEYENDAS_DE_SALDOS],
      };
    });
  }
}
