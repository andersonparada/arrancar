import type { CuentaParaRubro } from '../../dominio/origenes-de-rubro.js';
import type { ConceptoDeOrigenDto, CuentaDeOrigenDto } from '../dto/origenes.dto.js';

export type CuentaDelCatalogo = CuentaDeOrigenDto & CuentaParaRubro;

/** Lectura de las cuentas de Contabilidad y los conceptos del Libro de compras de la empresa. */
export interface CatalogoDeOrigenes {
  /** Las de resultados, de detalle y activas, por código. */
  cuentasElegibles(): Promise<CuentaDeOrigenDto[]>;
  /** Los activos, por nombre. */
  conceptosElegibles(): Promise<ConceptoDeOrigenDto[]>;
  /** Las de esos ids que existen en la empresa, por código. */
  cuentasPorId(ids: readonly string[]): Promise<CuentaDelCatalogo[]>;
  conceptosPorId(ids: readonly string[]): Promise<ConceptoDeOrigenDto[]>;
}
