import type { DatosDeLinea } from '../calculo/lineas.js';
import type { LineaCalculada } from '../calculo/salida.js';
import type { ClaseDeNovedad } from '../datos-de-novedad.js';
import type { DestinoDeLabor, FormaDePagoDeLabor } from '../datos-de-labor.js';
import type { DestinoDelCosto } from '../datos-de-puesto.js';

/** La clave de lo que no es de ninguna tarjeta: va al destino de la persona. */
export const DE_LA_PERSONA = '';

/** La clave de las comisiones: siempre a ventas, en la localidad y el área de la persona. */
export const DE_VENTAS = '#ventas';

/** Centavos de una línea (o pesos para repartirla) por tarjeta; `DE_LA_PERSONA` es la clave de lo que no es de ninguna. */
export type Bolsa = Map<string, number>;

/** Una tarjeta del día de la cuadrilla como la necesita el reparto. */
export interface TarjetaParaRepartir {
  tarjetaId: string;
  fecha: string;
  orden: number;
  /** La finca donde se trabajó. */
  localidadId: string;
  /** El de la labor; nulo, el de la persona. */
  destinoDeLaLabor: DestinoDeLabor | null;
  enSiembra: boolean;
}

/** La persona en una tarjeta: su parte del día y la novedad que la paga, si la paga una. */
export interface RenglonParaRepartir {
  tarjeta: TarjetaParaRepartir;
  renglonId: string;
  asistenciaId: string;
  novedadId: string | null;
  forma: FormaDePagoDeLabor;
  /** En diezmilésimas de día. */
  parte: number;
  /** Lo que cuenta su asistencia, en diezmilésimas: un día entero si la empresa o la lluvia lo cortaron. */
  cuentaDelDia: number;
  /** Tenía sueldo ese día: su parte del sueldo es de esta tarjeta, se pague como se pague la labor. */
  conSueldo: boolean;
}

export interface NovedadParaRepartir {
  id: string;
  fecha: string;
  clase: ClaseDeNovedad;
  asistenciaId: string | null;
  /** El renglón del que nació, o la asistencia u otro documento. */
  documentoDeOrigenId: string | null;
}

/** Lo que otra planilla aprobada ya repartió de una fecha a una tarjeta: pesa en el séptimo y el asueto. */
export interface GanadoAntes {
  fecha: string;
  tarjetaId: string | null;
  monto: number;
}

/** Lo que la persona trabajó, para repartir su recibo. Sin días de cuadrilla todo queda vacío. */
export interface TrabajoDeLaPersona {
  renglones: RenglonParaRepartir[];
  novedades: NovedadParaRepartir[];
  anteriores: GanadoAntes[];
}

export const SIN_TRABAJO: TrabajoDeLaPersona = { renglones: [], novedades: [], anteriores: [] };

/** El destino de la persona: el de su condición, en su localidad y su departamento. */
export interface DestinoDeLaPersona {
  destino: DestinoDelCosto;
  localidadId: string;
  departamentoId: string | null;
}

/** El recibo por repartir. */
export interface ReciboPorRepartir {
  lineas: readonly LineaCalculada[];
  /** Con dos decimales. */
  diasPagados: string;
  periodo: { desde: string; hasta: string };
  persona: DestinoDeLaPersona;
}

export interface DestinoDeUnaParte {
  tarjetaId: string | null;
  destino: DestinoDelCosto;
  localidadDeDestinoId: string;
  departamentoId: string | null;
  moduloDeRubro: 'cultivos' | null;
}

/** Lo de una línea que va a un destino (`repartos_de_linea`); las partes de una línea suman la línea. */
export interface ParteDeLinea extends DestinoDeUnaParte {
  /** Centavos. */
  monto: number;
}

export type MontoDeLinea = Pick<DatosDeLinea, 'monto'>;
