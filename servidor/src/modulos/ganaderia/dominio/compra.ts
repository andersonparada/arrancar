import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { anulado, type AnulacionDeRegistro, type MarcasDeAnulacion } from './anulacion-de-registro.js';
import { CompraInvalida } from './errores-de-salidas.js';
import { exigirDatosComunes, exigirTextoCorto } from './reglas-de-compras-y-ventas.js';

export type CompraId = Identificador<'CompraDeGanado'>;

/** Lo que dice quien compra: a quién, cuántas cabezas y con qué papeles. */
export interface DatosDeCompra {
  fecha: string;
  localidadId: string;
  proveedorId: string | null;
  proveedor: string;
  cabezas: number;
  pesoTotalKg: string | null;
  /** El precio pactado con el vendedor (informativo: no es el costo, que sale de la línea del libro). */
  precioTotal: string | null;
  moneda: string | null;
  precioIncluyeIva: boolean | null;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  observaciones: string | null;
}

export interface PropiedadesDeCompra extends DatosDeCompra, MarcasDeAnulacion {
  id: CompraId;
  empresaId: Identificador<'Empresa'>;
  numero: number;
  anioDeNumero: number;
}

/** Compra de ganado: el encabezado de las altas por compra. Sus reglas van aquí. */
export class Compra extends Entidad<CompraId> {
  private constructor(private propiedades: PropiedadesDeCompra) {
    super(propiedades.id);
  }

  /** @throws CompraInvalida si las cabezas, el peso, el precio, la guía o el proveedor no cumplen las reglas. */
  static registrar(
    empresaId: Identificador<'Empresa'>,
    datos: DatosDeCompra & { numero: number; anioDeNumero: number },
  ): Compra {
    exigirDatosComunes(datos, CompraInvalida);
    exigirTextoCorto(datos.proveedor, { maximo: 150, campo: 'Proveedor' }, CompraInvalida);
    if (datos.proveedor.length === 0) throw new CompraInvalida('Escriba el nombre del vendedor.');
    if ((datos.precioTotal === null) !== (datos.precioIncluyeIva === null))
      throw new CompraInvalida('Diga si el precio incluye IVA.');
    const marcas = { estado: 'vigente', anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null } as const;
    return new Compra({ ...datos, ...marcas, empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeCompra): Compra {
    return new Compra(propiedades);
  }

  /** @throws CambioSinEfecto si ya estaba anulada; MotivoMuyCorto si el motivo no sirve. */
  anular(anulacion: AnulacionDeRegistro): void {
    this.propiedades = anulado(this.propiedades, anulacion, 'La compra');
  }

  instantanea(): Readonly<PropiedadesDeCompra> {
    return { ...this.propiedades };
  }
}
