import type { TipoDePago } from '../datos-de-puesto.js';
import type { FormaDePagoDelAsistente } from './datos-de-jornada.js';

export interface DatosDelPago {
  tipoDePago: TipoDePago;
  conUnidades: boolean;
  /** Su condición tiene asignado el concepto de unidades de la jornada. */
  cobraElConcepto: boolean;
  /** Lo elegido para quien tiene pago mixto; sin ello, lo de la configuración. */
  elegida: 'dia' | 'tarea' | 'dia_y_tarea' | null;
  mixtoPorOmision: 'tarea' | 'dia_y_tarea';
}

type Regla = (datos: DatosDelPago) => FormaDePagoDelAsistente | null;

/** Cómo se le paga la jornada según cómo cobra (la tabla de §39.11). */
const REGLAS: Record<TipoDePago, Regla> = {
  destajo: ({ conUnidades }) => (conUnidades ? 'tarea' : null),
  mixto: ({ conUnidades, elegida, mixtoPorOmision }) => (conUnidades ? (elegida ?? mixtoPorOmision) : 'dia'),
  sueldo: ({ conUnidades, cobraElConcepto }) => (conUnidades && cobraElConcepto ? 'tarea' : 'sueldo'),
  jornal: ({ conUnidades, cobraElConcepto }) => (conUnidades && cobraElConcepto ? 'dia_y_tarea' : 'dia'),
  // Quien cobra solo comisión va de control: la jornada no le paga (PL-COM).
  comision: () => 'sueldo',
};

/** `null`: cobra por tarea y no tiene ninguna, así que no habría qué pagarle. */
export const formaDePagoDelAsistente = (datos: DatosDelPago): FormaDePagoDelAsistente | null =>
  REGLAS[datos.tipoDePago](datos);

export const pagaElDia = (forma: FormaDePagoDelAsistente) => forma === 'dia' || forma === 'dia_y_tarea';
export const pagaLaTarea = (forma: FormaDePagoDelAsistente) => forma === 'tarea' || forma === 'dia_y_tarea';
