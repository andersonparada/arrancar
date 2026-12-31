import type { FacturaDeOtroMes } from '../../dominio/libro/factura-de-otro-mes.js';
import type {
  DocumentoSinDte,
  DteConDocumento,
  DteSinRegistrar,
  SeccionDelCuadre,
} from '../../dominio/cuadre/cuadre-del-periodo.js';

/** Qué hay importado de la SAT para el mes. */
export interface ResumenDeLaCarga {
  dteDelMes: number;
  /** `AAAA-MM-DD`, en hora de Guatemala; nulo si no hay nada. */
  ultimaImportacion: string | null;
}

/**
 * Lecturas del cuadre SAT contra libro; RLS limita todo a la empresa de la transacción. `periodo` es `AAAA-MM-01`. Cada
 * lista trae las primeras filas y el total.
 */
export interface ConsultasDelCuadre {
  /** Las del mes del impuesto distinto al de la factura, vistas desde `periodo`. */
  facturasDeOtroMes(periodo: string): Promise<FacturaDeOtroMes[]>;
  resumenDeLaCarga(periodo: string): Promise<ResumenDeLaCarga>;
  /** DTE vigentes en la SAT que siguen pendientes o descartados, o cuyo registro se anuló o quedó en otro mes. */
  sinRegistrar(periodo: string): Promise<SeccionDelCuadre<DteSinRegistrar>>;
  /** DTE anulados en la SAT cuyo documento sigue vigente en el libro. */
  anuladosEnLaSat(periodo: string): Promise<SeccionDelCuadre<DteConDocumento>>;
  /** DTE vigentes en la SAT cuyo documento del libro tiene otro total o IVA. */
  montosDistintos(periodo: string): Promise<SeccionDelCuadre<DteConDocumento>>;
  /** Documentos vigentes con FEL que no está en ninguna fila de la bandeja. */
  documentosSinDte(periodo: string): Promise<SeccionDelCuadre<DocumentoSinDte>>;
}
