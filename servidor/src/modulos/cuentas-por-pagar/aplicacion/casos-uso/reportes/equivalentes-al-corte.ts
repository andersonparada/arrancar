import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { TipoDeCambioNoDisponible } from '../../../../core/monedas/dominio/errores.js';
import { MONEDA_DE_LIBROS, aQuetzales } from '../../../dominio/conversion-de-moneda.js';
import type {
  AvisoDelReporteDto,
  ConversionAlCorteDto,
  EquivalenteDeFilaDto,
  FilaDeSaldoDto,
} from '../../dto/saldos-al-corte.dto.js';
import type { TiposDeCambioPorPagar } from '../../puertos/puertos-de-moneda.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

/** El tipo de una moneda a una fecha de corte, o `null` si no hay un tipo utilizable. */
export interface TipoAlCorte {
  moneda: string;
  tipoDeCambio: string;
  fechaDelTipo: string;
}

/**
 * El equivalente en quetzales que muestran los reportes de moneda extranjera (§7.4.7): el tipo de la fecha de corte, dicho
 * en el reporte, aplicado a los totales de cada sección. Si no hay tipo utilizable, el reporte sale igual, sin equivalente
 * y con un aviso: un reporte de lo que se debe no puede fallar porque falte la publicación del Banguat.
 */
export class EquivalentesAlCorte {
  private readonly tipos = new Map<string, TipoAlCorte | null>();

  constructor(
    private readonly proveedorDeTipos: TiposDeCambioPorPagar,
    private readonly corte: string,
  ) {}

  /** El tipo de `moneda` al corte (`null` si falta). */
  async tipoDe(moneda: string): Promise<TipoAlCorte | null> {
    if (!this.tipos.has(moneda)) this.tipos.set(moneda, await this.buscar(moneda));
    return this.tipos.get(moneda) ?? null;
  }

  /** Lo que el reporte dice del tipo usado, para el encabezado de la sección. */
  async conversion(moneda: string): Promise<ConversionAlCorteDto> {
    const tipo = await this.tipoDe(moneda);
    return { tipoDeCambio: tipo?.tipoDeCambio ?? null, fechaDelTipo: tipo?.fechaDelTipo ?? null, fecha: this.corte };
  }

  /** Los quetzales que valen unos centavos de `moneda` al corte, como texto; `null` sin tipo. */
  async enQuetzales(moneda: string, centavos: number): Promise<string | null> {
    const tipo = await this.tipoDe(moneda);
    return tipo ? deCentavos(aQuetzales(centavos, tipo)) : null;
  }

  /** El tipo y el equivalente de una fila: nulos en las filas en quetzales y, en las extranjeras, sin tipo. */
  async deLaFila(moneda: string, centavos: number): Promise<EquivalenteDeFilaDto> {
    if (moneda === MONEDA_DE_LIBROS) return { tipoDeCambio: null, equivalenteEnQuetzales: null };
    const tipo = await this.tipoDe(moneda);
    return {
      tipoDeCambio: tipo?.tipoDeCambio ?? null,
      equivalenteEnQuetzales: await this.enQuetzales(moneda, centavos),
    };
  }

  /** Cada fila con su equivalente en quetzales; `centavosDe` dice qué monto de la fila se convierte (su saldo). */
  async conEquivalente<F extends { moneda: string }>(
    filas: readonly F[],
    centavosDe: (fila: F) => number,
  ): Promise<(F & EquivalenteDeFilaDto)[]> {
    const convertidas: (F & EquivalenteDeFilaDto)[] = [];
    for (const fila of filas) convertidas.push({ ...fila, ...(await this.deLaFila(fila.moneda, centavosDe(fila))) });
    return convertidas;
  }

  /** Una fila de R1 (y sus fichas) con el equivalente en quetzales de su saldo neto. */
  async conEquivalenteDeSaldo(moneda: string, fila: FilaDeSaldoDto): Promise<FilaDeSaldoDto> {
    const fichas = fila.fichas ? await this.conEquivalentesDeSaldo(moneda, fila.fichas) : undefined;
    const equivalente = await this.deLaFila(moneda, aCentavos(fila.saldoNeto));
    return { ...fila, ...equivalente, ...(fichas ? { fichas } : {}) };
  }

  conEquivalentesDeSaldo(moneda: string, filas: readonly FilaDeSaldoDto[]): Promise<FilaDeSaldoDto[]> {
    return unoPorUno(filas, (fila) => this.conEquivalenteDeSaldo(moneda, fila));
  }

  /** Las monedas sin tipo al corte, para avisarlo. */
  monedasSinTipo(): string[] {
    return [...this.tipos.entries()].filter(([, tipo]) => tipo === null).map(([moneda]) => moneda);
  }

  private async buscar(moneda: string): Promise<TipoAlCorte | null> {
    if (moneda === MONEDA_DE_LIBROS) return { moneda, tipoDeCambio: '1', fechaDelTipo: this.corte };
    try {
      const vigente = await this.proveedorDeTipos.vigente(moneda, this.corte);
      return { moneda, tipoDeCambio: vigente.referencia, fechaDelTipo: vigente.fechaDelTipo };
    } catch (error) {
      if (error instanceof TipoDeCambioNoDisponible) return null;
      throw error;
    }
  }
}

/** El aviso de las monedas sin tipo al corte; vacío si todas lo tienen. */
export function avisoDeMonedasSinTipo(equivalentes: EquivalentesAlCorte): AvisoDelReporteDto[] {
  const monedas = equivalentes.monedasSinTipo();
  if (monedas.length === 0) return [];
  return [
    {
      codigo: 'tipo_de_cambio_no_disponible',
      mensaje: `No hay tipo de cambio de ${monedas.join(', ')} para el corte: la sección va sin su equivalente en quetzales.`,
    },
  ];
}
