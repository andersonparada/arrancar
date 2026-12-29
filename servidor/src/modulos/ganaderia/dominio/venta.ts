import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { anulado, type AnulacionDeRegistro, type MarcasDeAnulacion } from './anulacion-de-registro.js';
import { CambioSinEfecto } from './errores-de-animales.js';
import { VentaInvalida } from './errores-de-salidas.js';
import { exigirDatosComunes, exigirPositivo, exigirTextoCorto } from './reglas-de-compras-y-ventas.js';
import type { ModuloDeDocumentoDeVenta } from './tipos-de-salida.js';

export type VentaId = Identificador<'VentaDeGanado'>;

/** Lo que dice quien vende: a quién, cuántas cabezas y con qué papeles. */
export interface DatosDeVenta {
  fecha: string;
  localidadId: string;
  clienteId: string | null;
  cliente: string;
  cabezas: number;
  pesoTotalKg: string | null;
  precioPorKg: string | null;
  precioTotal: string | null;
  moneda: string | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  observaciones: string | null;
}

/** El documento de venta (factura o venta de control) que respalda la salida, si ya se ligó. */
export interface DocumentoLigado {
  moduloDelDocumento: ModuloDeDocumentoDeVenta | null;
  documentoDeVentaId: string | null;
  /**
   * La factura del Libro de ventas que respalda el documento: ella misma, o la de la venta de Ventas y cobros. Es la
   * llave común de los dos módulos: una factura no respalda dos ventas de ganado.
   */
  facturaDelDocumentoId: string | null;
  ligadaEn: Date | null;
  ligadaPor: string | null;
  documentoAnulado: boolean;
  documentoAnuladoEn: Date | null;
}

export interface PropiedadesDeVenta extends DatosDeVenta, DocumentoLigado, MarcasDeAnulacion {
  id: VentaId;
  empresaId: Identificador<'Empresa'>;
  numero: number;
  anioDeNumero: number;
}

/** Lo que se sabe del documento al ligarlo: quién es, qué factura lo respalda, quién liga y cuándo. */
export interface DocumentoPorLigar {
  modulo: ModuloDeDocumentoDeVenta;
  documentoId: string;
  facturaId: string | null;
  por: string;
  en: Date;
}

const SIN_DOCUMENTO: DocumentoLigado = {
  moduloDelDocumento: null,
  documentoDeVentaId: null,
  facturaDelDocumentoId: null,
  ligadaEn: null,
  ligadaPor: null,
  documentoAnulado: false,
  documentoAnuladoEn: null,
};

/** Venta de ganado: el encabezado de las bajas por venta. Sus reglas van aquí. */
export class Venta extends Entidad<VentaId> {
  private constructor(private propiedades: PropiedadesDeVenta) {
    super(propiedades.id);
  }

  /** @throws VentaInvalida si las cabezas, el peso, el precio, la guía o el cliente no cumplen las reglas. */
  static registrar(
    empresaId: Identificador<'Empresa'>,
    datos: DatosDeVenta & { numero: number; anioDeNumero: number },
  ): Venta {
    exigirDatosComunes(datos, VentaInvalida);
    exigirPositivo(datos.precioPorKg, 'Precio por kilo', VentaInvalida);
    exigirTextoCorto(datos.cliente, { maximo: 150, campo: 'Cliente' }, VentaInvalida);
    if (datos.cliente.length === 0) throw new VentaInvalida('Escriba el nombre del comprador.');
    const marcas = { estado: 'vigente', anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null } as const;
    return new Venta({ ...datos, ...SIN_DOCUMENTO, ...marcas, empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeVenta): Venta {
    return new Venta(propiedades);
  }

  /**
   * Deja la venta ligada al documento (que el otro módulo ya validó). La unicidad la garantiza la base.
   * @throws CambioSinEfecto si la venta está anulada.
   */
  ligar(documento: DocumentoPorLigar): void {
    this.exigirVigente();
    this.propiedades = {
      ...this.propiedades,
      moduloDelDocumento: documento.modulo,
      documentoDeVentaId: documento.documentoId,
      facturaDelDocumentoId: documento.facturaId,
      ligadaEn: documento.en,
      ligadaPor: documento.por,
      documentoAnulado: false,
      documentoAnuladoEn: null,
    };
  }

  /** @throws CambioSinEfecto si la venta está anulada. */
  desligar(): void {
    this.exigirVigente();
    this.propiedades = { ...this.propiedades, ...SIN_DOCUMENTO };
  }

  private exigirVigente(): void {
    if (this.propiedades.estado === 'anulado')
      throw new CambioSinEfecto('La venta está anulada: no se le liga ni desliga un documento.');
  }

  /** Si tiene un documento ligado que sigue valiendo. */
  tieneDocumentoVigente(): boolean {
    return this.propiedades.documentoDeVentaId !== null && !this.propiedades.documentoAnulado;
  }

  /** @throws CambioSinEfecto si ya estaba anulada; MotivoMuyCorto si el motivo no sirve. */
  anular(anulacion: AnulacionDeRegistro): void {
    this.propiedades = anulado(this.propiedades, anulacion, 'La venta');
  }

  instantanea(): Readonly<PropiedadesDeVenta> {
    return { ...this.propiedades };
  }
}
