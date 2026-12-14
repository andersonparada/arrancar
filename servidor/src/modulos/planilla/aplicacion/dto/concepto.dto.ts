import type { DatosDeConcepto } from '../../dominio/datos-de-concepto.js';
import type { Afectaciones } from '../../dominio/naturalezas.js';

/** Un concepto tal como lo ve el usuario: lo escrito, lo que afecta (de su naturaleza o ajustado) y sus avisos. */
export interface ConceptoDto extends DatosDeConcepto, Afectaciones {
  id: string;
  /** Los sembrados por la ley llevan su clave y no se eliminan. */
  claveDeSistema: string | null;
  /** La fórmula usa `afiliado_igss`: puede pagar distinto a los no afiliados. */
  usaAfiliacion: boolean;
  afectacionesAjustadas: boolean;
  motivoDeAjuste: string | null;
  /** Textos fijos que la pantalla debe mostrar junto al concepto. */
  advertencias: string[];
}

/** Lo que se recibe para crear o cambiar un concepto, ya validado en su forma. */
export type SolicitudDeConcepto = DatosDeConcepto;

/** Lo que se recibe para ajustar a mano lo que afecta un concepto. */
export interface SolicitudDeAjusteDeAfectaciones {
  afectaciones: Afectaciones;
  motivo: string;
}
