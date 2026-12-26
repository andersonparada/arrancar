import type { DescuentoDeCalculo } from './entrada.js';

/** Las dos fechas que deciden de qué clase son unos alimentos. */
export type FechasDeLaOrden = Pick<DescuentoDeCalculo, 'fechaDeNotificacion' | 'alimentosAtrasadosDesde'>;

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
  /** Las otras fechas que puede tener según cada solicitud por separado, para saber si cambia de clase. */
  otrasFechas: readonly FechasDeLaOrden[];
  /** Desde cuándo no retendría si se autoriza terminarla o anularla. */
  sinEfectoDesde: string | null;
  /** Las órdenes del mismo embargo a las que esta continúa; vacía si no continúa a ninguna o ya no vale. */
  antecesoras: readonly string[];
}

/** El mismo embargo: una continúa a la otra. */
export const sonDelMismoEmbargo = (una: OrdenParaMedir, otra: OrdenParaMedir): boolean =>
  una.antecesoras.includes(otra.descuento.id) || otra.antecesoras.includes(una.descuento.id);

/** Las que en un período que termina `hasta` ya no cuentan: su continuación ya rige. */
export const reemplazadasEn = (ordenes: readonly OrdenParaMedir[], hasta: string): ReadonlySet<string> =>
  new Set(ordenes.flatMap(({ descuento, antecesoras }) => (descuento.fechaDeInicio <= hasta ? antecesoras : [])));

/** Por qué no se midió y todo lo retenido de la persona quedó en disputa. */
export type MotivoSinMedir = 'demasiadas_ordenes' | 'demasiadas_combinaciones';

/** Si una orden es de alimentos con prioridad: `en_duda` si lo que está sin confirmar puede cambiarlo. */
export type ClaseEnElRecibo = 'si' | 'no' | 'en_duda';

/** Lo que de un recibo hace falta guardar para medir otra vez al pagar. Dinero en centavos. */
export interface DatosDeLaMedicion {
  version: 1;
  /** Nulo si se midió. */
  sinMedir: MotivoSinMedir | null;
  margen: { disponible: number; retenido: number; noSuperaElMinimo: boolean };
  /** La base embargable según lo que alcance la orden: bonificación, aguinaldo y Bono 14, e indemnización. */
  bases: Record<string, number>;
  piso: number;
  parametros: Record<string, string>;
  reglas: { base: string; combinacion: string };
  fuentes: Record<string, number> | null;
  /** Las que corrieron en el recibo cuentan como alimentos presentes aunque no hayan pedido nada. */
  ordenes: { descuentoId: string; pidio: number; corrio: boolean; alimentos: ClaseEnElRecibo }[];
}

export interface MedicionDeLaLinea {
  /** Lo retenido que no se puede entregar sin que alguien lo resuelva. */
  enDisputa: number;
  datos: DatosDeLaMedicion;
}
