export type FormatoDeFecha = 'dd/mm/aaaa' | 'aaaa-mm-dd' | 'mm/dd/aaaa';

/** Cómo prefiere ver fechas y números la empresa (ver `core.regional.*` en Configuración). */
export interface AjustesRegionales {
  zonaHoraria: string;
  formatoFecha: FormatoDeFecha;
  decimalesMontos: number;
  decimalesCantidades: number;
}

export const AJUSTES_REGIONALES_PREDETERMINADOS: AjustesRegionales = {
  zonaHoraria: 'America/Guatemala',
  formatoFecha: 'dd/mm/aaaa',
  decimalesMontos: 2,
  decimalesCantidades: 2,
};

const SIN_VALOR = '—';
/** Montos y cantidades nunca se muestran con menos de dos decimales, aunque la configuración diga menos. */
export const DECIMALES_MINIMOS = 2;
const FECHA_SIN_HORA = /^(\d{4})-(\d{2})-(\d{2})$/;
const IDIOMA = 'es-GT';

type Instante = string | Date | null | undefined;
type Numero = string | number | null | undefined;

/** Da formato a fechas, montos y cantidades según los ajustes de la empresa. */
export class FormatoRegional {
  constructor(private readonly ajustes: AjustesRegionales) {}

  fecha(valor: Instante): string {
    if (!valor) return SIN_VALOR;
    const { dia, mes, anio } = this.partesDeLaFecha(valor);
    const porFormato: Record<FormatoDeFecha, string> = {
      'dd/mm/aaaa': `${dia}/${mes}/${anio}`,
      'aaaa-mm-dd': `${anio}-${mes}-${dia}`,
      'mm/dd/aaaa': `${mes}/${dia}/${anio}`,
    };
    return porFormato[this.ajustes.formatoFecha];
  }

  /** Solo la hora, en la zona de la empresa. */
  hora(valor: Instante): string {
    if (!valor) return SIN_VALOR;
    const hora = new Intl.DateTimeFormat(IDIOMA, { timeStyle: 'short', timeZone: this.ajustes.zonaHoraria });
    return hora.format(new Date(valor));
  }

  fechaHora(valor: Instante): string {
    if (!valor) return SIN_VALOR;
    return `${this.fecha(valor)} ${this.hora(valor)}`;
  }

  /** Recibe texto para no perder precisión en los decimales que manda el servidor. */
  monto(valor: Numero, moneda = 'GTQ'): string {
    if (!hayNumero(valor)) return SIN_VALOR;
    const decimales = Math.max(DECIMALES_MINIMOS, this.ajustes.decimalesMontos);
    return new Intl.NumberFormat(IDIOMA, {
      style: 'currency',
      currency: moneda,
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    }).format(Number(valor));
  }

  /** `decimales` fija cuántos lleva la cifra (una superficie en manzanas lleva cuatro); sin él, los de la empresa. */
  cantidad(valor: Numero, unidad?: string, decimalesPropios?: number): string {
    if (!hayNumero(valor)) return SIN_VALOR;
    const decimales = decimalesPropios ?? Math.max(DECIMALES_MINIMOS, this.ajustes.decimalesCantidades);
    const numero = new Intl.NumberFormat(IDIOMA, {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    }).format(Number(valor));
    return unidad ? `${numero} ${unidad}` : numero;
  }

  /** La cantidad de un artículo de inventario: de 2 a 4 decimales, como las guarda el servidor. */
  cantidadDeInventario(valor: Numero, unidad?: string): string {
    if (!hayNumero(valor)) return SIN_VALOR;
    const numero = new Intl.NumberFormat(IDIOMA, { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(
      Number(valor),
    );
    return unidad ? `${numero} ${unidad}` : numero;
  }

  /** El costo de una unidad: de 2 a 6 decimales, para que un costo chico no se redondee a otro. */
  costoUnitario(valor: Numero, moneda = 'GTQ'): string {
    if (!hayNumero(valor)) return SIN_VALOR;
    return new Intl.NumberFormat(IDIOMA, {
      style: 'currency',
      currency: moneda,
      minimumFractionDigits: 2,
      maximumFractionDigits: 6,
    }).format(Number(valor));
  }

  /**
   * El día del calendario en la zona horaria de la empresa, no en la del navegador.
   * Una fecha sin hora ("2026-01-15", la que se elige en un calendario) es ese día
   * tal cual: pasarla por la zona horaria la correría al día anterior.
   */
  private partesDeLaFecha(valor: string | Date): { dia: string; mes: string; anio: string } {
    const sinHora = typeof valor === 'string' ? FECHA_SIN_HORA.exec(valor) : null;
    if (sinHora) return { anio: sinHora[1]!, mes: sinHora[2]!, dia: sinHora[3]! };
    const partes = new Intl.DateTimeFormat('en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: this.ajustes.zonaHoraria,
    }).formatToParts(new Date(valor));
    const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? '';
    return { dia: parte('day'), mes: parte('month'), anio: parte('year') };
  }
}

function hayNumero(valor: Numero): valor is string | number {
  return valor !== null && valor !== undefined && valor !== '' && !Number.isNaN(Number(valor));
}
