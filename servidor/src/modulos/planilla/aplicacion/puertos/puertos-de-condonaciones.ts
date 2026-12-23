import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CondonacionGuardada, CondonacionRegistrada } from '../../dominio/condonacion.js';

/** La persona y el alcance de un descuento: donde caen las filas y las novedades que nacen de él. */
export interface UbicacionDelDescuento {
  trabajadorId: string;
  localidadId: string;
  grupoDePagoId: string;
}

/** Guarda las condonaciones; solo se agregan. */
export interface RepositorioDeCondonaciones {
  agregar(condonacion: CondonacionRegistrada, ubicacion: UbicacionDelDescuento & { empresaId: string }): Promise<void>;
  /** La condonación del descuento, con la fila bloqueada hasta el final de la transacción. */
  bloquear(descuentoId: string, condonacionId: string): Promise<CondonacionGuardada | null>;
  /** La marca anulada; quién y cuándo los escribe la base, que además revisa que se pueda (`AR010`). */
  anular(condonacionId: string, anulacion: { fecha: string; motivo: string }): Promise<void>;
  listarDe(descuentoId: string): Promise<CondonacionGuardada[]>;
  /** ¿Hay alguna condonación vigente de este descuento? */
  hayDe(descuentoId: string): Promise<boolean>;
  /** ¿Se registró una condonación después que el abono o reintegro? Cuenta el momento guardado en la base, no la fecha. */
  hayPosteriorA(descuentoId: string, abonoId: string): Promise<boolean>;
}

/** Los conceptos de sistema con los que un descuento pone una novedad en la planilla. */
export type ConceptoDeNovedadDeDescuento = 'condonacion_de_deuda' | 'condonacion_aplicada' | 'reintegro_de_descuento';

export interface PedidoDeNovedades {
  descuento: UbicacionDelDescuento;
  /** La condonación o el reintegro que las origina. */
  documentoId: string;
  montoCentavos: number;
  conceptos: readonly ConceptoDeNovedadDeDescuento[];
}

/** Las novedades que genera Planilla misma: no se editan ni se anulan desde Novedades (§37.5 f). */
export interface NovedadesDeDescuentos {
  /** Las crea con la fecha de hoy. @returns sus ids, en el orden de los conceptos. */
  agregar(operador: Operador, pedido: PedidoDeNovedades): Promise<string[]>;
  /**
   * Les pone la fecha y el grupo de la planilla que las tomará. Va después de guardar el reintegro o la condonación: la
   * regla mira desde cuándo corre su descuento (una persona recontratada, §37.31, 4).
   */
  ubicar(operador: Operador, trabajadorId: string): Promise<void>;
  /** ¿Una planilla aprobada o pagada ya pagó esta novedad? */
  laPagoUnaPlanilla(novedadId: string): Promise<boolean>;
  /** Anula las novedades vigentes que puso un documento. @returns cuántas anuló. */
  retirarDelDocumento(documentoId: string): Promise<number>;
  /** Anula la novedad de un reintegro anulado; la base no deja si una planilla aprobada ya la tomó (`AR010`). */
  retirar(novedadId: string): Promise<void>;
}
