import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirFecha } from './datos-de-ciclo.js';
import { CompraYaContadaInvalida, CompraYaContadaYaDeshecha } from './errores-de-ya-contado.js';

export type CompraYaContadaId = Identificador<'CompraYaContada'>;

/** Qué parte de una línea de compra ya estaba en el saldo inicial de un ciclo. */
export interface DatosDeCompraYaContada {
  localidadId: string;
  cicloId: string;
  lineaDeDocumentoId: string;
  documentoDeCompraId: string;
  conceptoDeGastoId: string;
  /** La emisión de la compra, sin mover: Contabilidad calcula la fecha de la partida. */
  fechaDelOrigen: string;
  montoCentavos: number;
  /** La parte de `montoCentavos` que es IVA no acreditable. */
  ivaNoAcreditableCentavos: number;
}

export interface PropiedadesDeCompraYaContada extends DatosDeCompraYaContada {
  id: CompraYaContadaId;
  empresaId: Identificador<'Empresa'>;
  estado: 'vigente' | 'anulada';
  anulacion: { fecha: string; motivo: string } | null;
}

function exigirDatosValidos(datos: DatosDeCompraYaContada): void {
  const { montoCentavos: monto, ivaNoAcreditableCentavos: iva } = datos;
  exigirFecha(datos.fechaDelOrigen, 'Fecha de la compra');
  if (!Number.isSafeInteger(monto) || monto <= 0)
    throw new CompraYaContadaInvalida('El monto ya contado debe ser mayor que cero.');
  if (!Number.isSafeInteger(iva) || iva < 0 || iva > monto)
    throw new CompraYaContadaInvalida('El IVA no acreditable no puede ser negativo ni pasar del monto.');
}

/** La marca «ya está contado» (CU-5g). No suma nada al ciclo y, una vez registrada, solo se deshace. */
export class CompraYaContada extends Entidad<CompraYaContadaId> {
  private constructor(private propiedades: PropiedadesDeCompraYaContada) {
    super(propiedades.id);
  }

  /** @throws CompraYaContadaInvalida si los datos no cumplen las reglas. */
  static registrar(empresaId: Identificador<'Empresa'>, datos: DatosDeCompraYaContada): CompraYaContada {
    exigirDatosValidos(datos);
    const id = Identificador.nuevo() as CompraYaContadaId;
    return new CompraYaContada({ ...datos, id, empresaId, estado: 'vigente', anulacion: null });
  }

  static reconstruir(propiedades: PropiedadesDeCompraYaContada): CompraYaContada {
    return new CompraYaContada(propiedades);
  }

  /**
   * @throws CompraYaContadaYaDeshecha si ya estaba deshecha.
   * @throws CompraYaContadaInvalida si falta el motivo, es muy largo o la fecha es anterior a la de la compra.
   */
  anular(anulacion: { fecha: string; motivo: string }): void {
    if (this.propiedades.estado === 'anulada') throw new CompraYaContadaYaDeshecha();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300) throw new CompraYaContadaInvalida('El motivo lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fechaDelOrigen)
      throw new CompraYaContadaInvalida('No se puede deshacer con fecha anterior a la de la compra.');
    this.propiedades = { ...this.propiedades, estado: 'anulada', anulacion: { fecha: anulacion.fecha, motivo } };
  }

  instantanea(): Readonly<PropiedadesDeCompraYaContada> {
    return { ...this.propiedades };
  }
}
