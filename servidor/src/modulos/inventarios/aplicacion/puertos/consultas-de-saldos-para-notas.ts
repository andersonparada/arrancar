import type { EntradaDevolvible } from '../../dominio/devolucion.js';
import type { EntradaDelFlete } from '../../dominio/rebaja-de-flete.js';

/** Un renglón de saldo inicial al que se le puede aplicar una nota: la entrada y con qué se reconoce. */
export interface RenglonDeSaldoParaNota extends EntradaDevolvible {
  articuloNombre: string;
  articuloCodigo: string;
  unidadBaseNombre: string;
  loteCodigo: string | null;
  bodegaNombre: string;
}

/** Lo que una línea de flete repartió y a qué entradas. */
export interface FleteRepartido {
  lineaId: string;
  entradas: EntradaDelFlete[];
}

/** Lo que las notas sobre el saldo inicial y sobre un flete (INV-5e) necesitan saber del kardex, y sus guardias. */
export interface ConsultasDeSaldosParaNotas {
  /** Los renglones vigentes de saldo inicial de las bodegas que ve el usuario; con `ids`, solo esos. */
  renglones(ids?: readonly string[]): Promise<RenglonDeSaldoParaNota[]>;
  /** Las líneas de la factura que se repartieron como costo adicional, con lo que las notas ya les rebajaron. */
  fletesDeLaFactura(documentoDeCompraId: string): Promise<FleteRepartido[]>;
  /** Los documentos vigentes (devoluciones, rebajas, costos) que citan el renglón de saldo inicial. */
  documentosQueCitan(movimientoId: string): Promise<string[]>;
  /** Los documentos vigentes que aplican al saldo inicial una nota de la factura. */
  notasAplicadasAlSaldo(facturaId: string): Promise<string[]>;
  /** Las rebajas vigentes sobre los fletes que repartió ese costo adicional. */
  rebajasDelCostoAdicional(documentoId: string): Promise<string[]>;
}
