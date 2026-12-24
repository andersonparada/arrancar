import type { DescuentoDeCalculo } from './entrada.js';

/**
 * Una orden de embargo vista para medir lo que está en disputa (`docs/modulos/diseno-planilla.md` §43.5): como está hoy y
 * lo que de ella todavía no ha confirmado otra persona.
 */
export interface OrdenParaMedir {
  descuento: DescuentoDeCalculo;
  /** Cómo quedaría si se autoriza lo que está pendiente de lo que la orden pide. */
  pediria: DescuentoDeCalculo | null;
  /** Nadie confirmó su lugar: puede ir delante de cualquiera de su clase. */
  sinLugar: boolean;
  /** Con las otras fechas posibles, para saber si cambia de clase. */
  conOtraFecha: DescuentoDeCalculo | null;
  /** Desde cuándo no retendría si se autoriza terminarla o anularla. */
  sinEfectoDesde: string | null;
}

/** Lo que de un recibo hace falta guardar para medir otra vez al pagar. Dinero en centavos. */
export interface DatosDeLaMedicion {
  version: 1;
  margen: { disponible: number; retenido: number; noSuperaElMinimo: boolean };
  /** La base embargable según lo que alcance la orden: bonificación, aguinaldo y Bono 14, e indemnización. */
  bases: Record<string, number>;
  piso: number;
  parametros: Record<string, string>;
  reglas: { base: string; combinacion: string };
  fuentes: Record<string, number> | null;
  ordenes: { descuentoId: string; pidio: number }[];
}

export interface MedicionDeLaLinea {
  /** Lo retenido que no se puede entregar sin que alguien lo resuelva. */
  enDisputa: number;
  datos: DatosDeLaMedicion;
}
