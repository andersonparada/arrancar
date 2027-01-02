import type { ProductoSinConcepto } from '../../dominio/conceptos-de-la-factura.js';

/** Solo id y nombre: quien registra puede no tener permiso de ver los conceptos del Libro. */
export interface OpcionDeConcepto {
  id: string;
  nombre: string;
  /** El ingreso ya se anotó en la cuenta general y este concepto tiene otra: solo se avisa. */
  otraCuenta: boolean;
}

export interface ProductoPorElegirDto extends ProductoSinConcepto {
  propuestoId: string | null;
  /** El propuesto es el que el producto tiene hoy. */
  esElDeHoy: boolean;
  conceptos: OpcionDeConcepto[];
}

export interface ConceptosDeSuFacturaDto {
  productos: ProductoPorElegirDto[];
}
