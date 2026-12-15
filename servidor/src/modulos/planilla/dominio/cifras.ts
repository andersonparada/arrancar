import type { ClaveDeParametro } from './parametros-legales.js';
import type { ActividadDeSalarioMinimo, Circunscripcion } from './salario-minimo.js';
import type { ConVigencia } from './vigencia.js';

/**
 * Las cinco tablas de cifras de la ley (`docs/modulos/diseno-planilla.md` §3.4). Los números decimales viajan como
 * texto (`"4.8300"`) y los montos de dinero como texto con dos decimales; nunca como flotantes.
 */

interface Documentada extends ConVigencia {
  id: string;
  /** Acuerdo, decreto o artículo de donde sale la cifra. */
  fuente: string;
}

export interface ParametroLegal extends Documentada {
  clave: ClaveDeParametro;
  valor: string;
}

export interface SalarioMinimo extends Documentada {
  actividad: ActividadDeSalarioMinimo;
  circunscripcion: Circunscripcion;
  diario: string;
  mensual: string;
}

export interface CircunscripcionDeDepartamento extends Documentada {
  departamentoCodigo: string;
  circunscripcion: Circunscripcion;
}

/** Cómo se compara la antigüedad con el mínimo del escalón: `mayor` es estricto (más de 2 meses), el otro la incluye. */
export type ComparacionDeEscalon = 'mayor' | 'mayor_o_igual';

/** Un escalón de CT art. 67: con esta antigüedad mínima, el patrono cubre tantos meses al porcentaje indicado. */
export interface EscalonDeSuspension extends Documentada {
  antiguedadMinimaMeses: number;
  comparacion: ComparacionDeEscalon;
  mesesCubiertos: number;
  porcentaje: string;
}

/** A quiénes alcanza un asueto. */
export type AplicaAsueto = 'todos' | 'madres';

/** Un asueto que una ley agrega o quita al calendario del Código de Trabajo; la `fecha` es su vigencia. */
export interface AsuetoLaboral {
  id: string;
  fecha: string;
  version: number;
  efecto: 'agrega' | 'quita';
  nombre: string;
  medioDia: boolean;
  /** Quiénes lo gozan: todos o solo las madres trabajadoras (el 10 de mayo). */
  aplicaA: AplicaAsueto;
  fuente: string;
}

/** Lo que soporte envía para agregar una cifra: la versión la asigna el sistema (1 o la siguiente de la misma vigencia). */
export type NuevaCifra<F> = Omit<F, 'id' | 'version'>;
