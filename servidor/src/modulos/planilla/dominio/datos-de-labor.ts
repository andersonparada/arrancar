import { DESTINOS_DEL_COSTO } from './datos-de-puesto.js';
import type { ActividadDeSalarioMinimo } from './salario-minimo.js';

/** `comun_del_campo` solo se ofrece con Cultivos activo (`diseno-dia-de-la-cuadrilla.md` §5.1). */
export const DESTINOS_DE_LABOR = [...DESTINOS_DEL_COSTO, 'comun_del_campo'] as const;
export const FORMAS_DE_PAGO_DE_LABOR = ['dia', 'hora', 'destajo'] as const;
export const CANTIDADES_PROPUESTAS = ['por_persona', 'total_del_grupo'] as const;
export const ESTADOS_DE_PRECIO = ['vigente', 'anulado'] as const;

export type DestinoDeLabor = (typeof DESTINOS_DE_LABOR)[number];
export type FormaDePagoDeLabor = (typeof FORMAS_DE_PAGO_DE_LABOR)[number];
export type CantidadPropuesta = (typeof CANTIDADES_PROPUESTAS)[number];
export type EstadoDePrecio = (typeof ESTADOS_DE_PRECIO)[number];

/** Con qué concepto de ley se paga cada forma si no se elige otro. */
export const CLAVE_DE_CONCEPTO_POR_FORMA: Record<FormaDePagoDeLabor, string> = {
  dia: 'jornal',
  hora: 'hora_ordinaria',
  destajo: 'destajo',
};

export interface DatosDeLabor {
  nombre: string;
  /** Nulo: el de la persona. */
  destinoDelCosto: DestinoDeLabor | null;
  /** Nulo: la de la persona. */
  actividad: ActividadDeSalarioMinimo | null;
  construccionOMejora: boolean;
  peligrosa: boolean;
}

/** Cómo se paga una labor: cada tarjeta que ve quien anota el día (§5.2). */
export interface DatosDeForma {
  variante: string | null;
  forma: FormaDePagoDeLabor;
  unidad: string | null;
  medida: string | null;
  usaJornalDeLaPersona: boolean;
  seSumaAlDia: boolean;
  cantidadPropuesta: CantidadPropuesta;
  m2PorUnidad: string | null;
  conceptoId: string;
  predeterminada: boolean;
}
