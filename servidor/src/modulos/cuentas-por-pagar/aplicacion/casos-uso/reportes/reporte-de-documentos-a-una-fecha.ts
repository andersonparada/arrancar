import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MONEDA_DE_LIBROS } from '../../../dominio/conversion-de-moneda.js';
import { filaDeDocumentoDto, totalesDeDocumentosDto } from '../../dto/dto-de-saldos-al-corte.js';
import type {
  FilaDeDocumentoAlCorteDto,
  ReporteDeDocumentosAUnaFechaDto,
  TotalesDeDocumentosEnMonedaDto,
} from '../../dto/saldos-al-corte.dto.js';
import type { PaginacionDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type {
  BaseDelCorte,
  FiltroDeDocumentosAlCorte,
  PaginaDeDocumentosAlCorte,
  TotalesDeDocumentosEnMoneda,
} from '../../puertos/puertos-de-saldos-al-corte.js';
import { avisosDelCorte, LEYENDAS_DE_SALDOS } from './avisos-de-saldos.js';
import { baseDelCorte, type DependenciasDeReportesDeSaldos } from './base-del-corte.js';
import { avisoDeMonedasSinTipo, EquivalentesAlCorte } from './equivalentes-al-corte.js';

/** Los filtros de R2: lo común del corte más los propios del detalle; el corte y la fecha de inicio los fija el reporte. */
export type SolicitudDeDocumentosAUnaFecha = Omit<
  FiltroDeDocumentosAlCorte,
  'empresaId' | 'corte' | 'fechaDeInicio'
> & {
  corte?: string;
};

const SIN_TOTALES: TotalesDeDocumentosEnMoneda = {
  moneda: MONEDA_DE_LIBROS,
  cantidad: 0,
  totalCentavos: 0,
  retencionesCentavos: 0,
  pagadoCentavos: 0,
  saldoCentavos: 0,
  comprometidoCentavos: 0,
};

/** Las sumas de una moneda con su equivalente en quetzales al tipo del corte. */
async function totalesEnMoneda(
  totales: TotalesDeDocumentosEnMoneda,
  equivalentes: EquivalentesAlCorte,
): Promise<TotalesDeDocumentosEnMonedaDto> {
  return {
    moneda: totales.moneda,
    cantidad: totales.cantidad,
    ...totalesDeDocumentosDto(totales),
    conversion: await equivalentes.conversion(totales.moneda),
    saldoEnQuetzales: await equivalentes.enQuetzales(totales.moneda, totales.saldoCentavos),
  };
}

/** La suma de los saldos de todas las monedas en quetzales; nula si a alguna le falta el tipo. */
function saldoGeneral(totales: readonly TotalesDeDocumentosEnMonedaDto[]): string | null {
  if (totales.some(({ saldoEnQuetzales }) => saldoEnQuetzales === null)) return null;
  return deCentavos(totales.reduce((suma, { saldoEnQuetzales }) => suma + aCentavos(saldoEnQuetzales ?? '0'), 0));
}

async function totalesPorMoneda(
  totales: TotalesDeDocumentosEnMoneda[],
  equivalentes: EquivalentesAlCorte,
): Promise<TotalesDeDocumentosEnMonedaDto[]> {
  const porMoneda: TotalesDeDocumentosEnMonedaDto[] = [];
  for (const fila of totales) porMoneda.push(await totalesEnMoneda(fila, equivalentes));
  return porMoneda;
}

/**
 * R2: los cargos con su saldo a una fecha de corte (pendientes, vencidos, por vencer, sin contraseña, por estado de pago…).
 * Con `pagina` entrega esa página y los totales de todo lo filtrado; sin ella (Excel), todos los cargos. Cada fila lleva su
 * moneda y los totales van por moneda, con su equivalente en quetzales al tipo del corte: nunca se suma una moneda con otra.
 */
export class ReporteDeDocumentosAUnaFecha {
  constructor(private readonly dependencias: DependenciasDeReportesDeSaldos) {}

  ejecutar(
    operador: Operador,
    solicitud: SolicitudDeDocumentosAUnaFecha,
    pagina: PaginacionDeDocumentos | null,
  ): Promise<ReporteDeDocumentosAUnaFechaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const base = await baseDelCorte(this.dependencias, operador, solicitud);
      return this.armar(base, await this.dependencias.consultas.documentos({ ...solicitud, ...base }, pagina), pagina);
    });
  }

  /** Los cargos, cada uno con su equivalente en quetzales al tipo del corte. */
  private async filasConEquivalente(
    resultado: PaginaDeDocumentosAlCorte,
    corte: string,
    equivalentes: EquivalentesAlCorte,
  ): Promise<FilaDeDocumentoAlCorteDto[]> {
    return equivalentes.conEquivalente(
      resultado.filas.map((fila) => filaDeDocumentoDto(fila, corte)),
      (fila) => aCentavos(fila.saldo),
    );
  }

  private async armar(
    base: BaseDelCorte,
    resultado: PaginaDeDocumentosAlCorte,
    pagina: PaginacionDeDocumentos | null,
  ): Promise<ReporteDeDocumentosAUnaFechaDto> {
    const equivalentes = new EquivalentesAlCorte(this.dependencias.tipos, base.corte);
    const porMoneda = await totalesPorMoneda(resultado.totalesPorMoneda, equivalentes);
    const quetzales = resultado.totalesPorMoneda.find(({ moneda }) => moneda === MONEDA_DE_LIBROS) ?? SIN_TOTALES;
    const avisos = avisosDelCorte(await this.dependencias.consultas.avisosDelCorte(base), base);
    return {
      corte: base.corte,
      fechaDeInicio: base.fechaDeInicio,
      filas: await this.filasConEquivalente(resultado, base.corte, equivalentes),
      total: resultado.totalesPorMoneda.reduce((suma, { cantidad }) => suma + cantidad, 0),
      pagina: pagina?.pagina ?? 1,
      limite: pagina?.limite ?? null,
      totales: totalesDeDocumentosDto(quetzales),
      totalesPorMoneda: porMoneda,
      saldoGeneralEnQuetzales: saldoGeneral(porMoneda),
      avisos: [...avisos, ...avisoDeMonedasSinTipo(equivalentes)],
      leyendas: LEYENDAS_DE_SALDOS,
    };
  }
}
