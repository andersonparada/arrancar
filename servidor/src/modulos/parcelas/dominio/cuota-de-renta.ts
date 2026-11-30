import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { CuotaPrevista } from './calendario-de-renta.js';
import type { Contrato } from './contrato.js';
import { CuotaNoDocumentada, CuotaNoPendiente } from './errores-de-cuota.js';
import type { FormaDeRenta } from './datos-de-contrato.js';
import { textoObligatorio, textoOpcional } from './reglas-de-parcela.js';

export type CuotaDeRentaId = Identificador<'CuotaDeRenta'>;

export type EstadoDeCuota = 'pendiente' | 'documentada' | 'omitida';

export interface PropiedadesDeCuota {
  id: CuotaDeRentaId;
  empresaId: Identificador<'Empresa'>;
  contratoId: Identificador<'Contrato'>;
  numero: number;
  vencimiento: string;
  periodoDesde: string;
  periodoHasta: string;
  /** La forma de renta y el porcentaje de la cosecha pactados al generarse la cuota. */
  formaDeRenta: FormaDeRenta;
  porcentajeDeCosecha: string | null;
  /** Dinero como texto con dos decimales; nulo si la renta no es en dinero. */
  monto: string | null;
  /** La moneda del monto; nula si la renta no es en dinero. */
  moneda: string | null;
  /** El producto y la unidad de la especie (por cantidad o porcentaje de la cosecha); nulos en dinero. */
  producto: string | null;
  unidadDeEspecie: string | null;
  /** Especie por cantidad; nulo en dinero y en porcentaje de la cosecha. */
  cantidad: string | null;
  estado: EstadoDeCuota;
  referencia: string | null;
  marcadaEn: Date | null;
  marcadaPor: string | null;
  motivoDeOmision: string | null;
}

/** Quién y cuándo cambia el estado de una cuota. */
interface Marca {
  usuarioId: string;
  cuando: Date;
}

/**
 * Una cuota del calendario de rentas de un contrato: lo que se espera pagar o cobrar en una fecha. Es un recordatorio:
 * `documentada` solo dice que alguien marcó que la factura llegó o el cobro se hizo (con una referencia de texto);
 * `omitida` la deja fuera con su motivo (renta condonada, contrato terminado).
 */
export class CuotaDeRenta extends Entidad<CuotaDeRentaId> {
  private constructor(private propiedades: PropiedadesDeCuota) {
    super(propiedades.id);
  }

  /** Una cuota pendiente del contrato, con el monto o la cantidad que pacta su renta por período. */
  static desdeElCalendario(contrato: Contrato, prevista: CuotaPrevista): CuotaDeRenta {
    const { empresaId, formaDeRenta, montoPorPeriodo, cantidadPorPeriodo, ...pactado } = contrato.instantanea();
    return new CuotaDeRenta({
      ...prevista,
      id: Identificador.nuevo(),
      empresaId,
      contratoId: contrato.id,
      // Solo un contrato con renta tiene cuotas.
      formaDeRenta: formaDeRenta as FormaDeRenta,
      porcentajeDeCosecha: formaDeRenta === 'especie_porcentaje' ? pactado.porcentajeDeCosecha : null,
      monto: formaDeRenta === 'dinero' ? montoPorPeriodo : null,
      moneda: formaDeRenta === 'dinero' ? pactado.moneda : null,
      producto: formaDeRenta === 'dinero' ? null : pactado.producto,
      unidadDeEspecie: formaDeRenta === 'especie_cantidad' ? pactado.unidadDeEspecie : null,
      cantidad: formaDeRenta === 'especie_cantidad' ? cantidadPorPeriodo : null,
      estado: 'pendiente',
      referencia: null,
      marcadaEn: null,
      marcadaPor: null,
      motivoDeOmision: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeCuota): CuotaDeRenta {
    return new CuotaDeRenta(propiedades);
  }

  /**
   * Marca que ya llegó la factura o se cobró.
   * @throws CuotaNoPendiente si ya está documentada u omitida.
   * @throws DatoInvalido si la referencia pasa de 150 caracteres.
   */
  marcar(marca: Marca & { referencia: string | null }): void {
    this.exigirPendiente();
    this.propiedades = {
      ...this.propiedades,
      estado: 'documentada',
      referencia: textoOpcional(marca.referencia, 'Referencia', 150),
      marcadaEn: marca.cuando,
      marcadaPor: marca.usuarioId,
    };
  }

  /**
   * Vuelve a pendiente una cuota marcada por error.
   * @throws CuotaNoDocumentada si no está documentada.
   */
  desmarcar(): void {
    if (this.propiedades.estado !== 'documentada') throw new CuotaNoDocumentada();
    this.propiedades = {
      ...this.propiedades,
      estado: 'pendiente',
      referencia: null,
      marcadaEn: null,
      marcadaPor: null,
    };
  }

  /**
   * Deja la cuota fuera del calendario con su motivo.
   * @throws CuotaNoPendiente si ya está documentada u omitida.
   * @throws DatoInvalido si falta el motivo o pasa de 300 caracteres.
   */
  omitir(omision: Marca & { motivo: string }): void {
    this.exigirPendiente();
    this.propiedades = {
      ...this.propiedades,
      estado: 'omitida',
      motivoDeOmision: textoObligatorio(omision.motivo, 'Motivo', 300),
      marcadaEn: omision.cuando,
      marcadaPor: omision.usuarioId,
    };
  }

  instantanea(): Readonly<PropiedadesDeCuota> {
    return { ...this.propiedades };
  }

  private exigirPendiente(): void {
    if (this.propiedades.estado !== 'pendiente') throw new CuotaNoPendiente();
  }
}
