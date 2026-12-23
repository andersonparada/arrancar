import type { TipoDePago } from '../../dominio/datos-de-puesto.js';
import type { DatoDelPlazo } from '../../dominio/cuadrillas/avisos-de-cuadrilla.js';
import type { PersonaDeAltaRapida } from './trabajador.dto.js';

/** Lo que conviene saber antes de llenar los datos de una persona nueva al repartir. */
export interface DatosParaLasAltasDto {
  cuadrillaId: string;
  fecha: string;
  vigenteDesde: string;
  faltaParaElPlazo: DatoDelPlazo[];
  jornadasAnteriores: Array<{ jornadaId: string; fecha: string; personas: number }>;
  /** Anteriores sin repartir de localidades que el usuario no ve: solo se cuentan. */
  jornadasAnterioresFueraDeAlcance: number;
  altasConJornadasAnteriores: 'avisar' | 'bloquear';
  /** Cómo cobrará quien se dé de alta con el puesto de la cuadrilla. */
  tipoDePago: TipoDePago | null;
  cobraLasUnidades: boolean;
  /** La jornada ya es vieja según `planilla.cuadrillas.dias_para_avisar_jornada_antigua`. */
  jornadaAntigua: boolean;
}

/** Alguien ya registrado que no trabaja aquí ese día: o empezó después o su relación terminó. */
export interface PersonaFueraDeLaFechaDto {
  trabajadorId: string;
  nombre: string;
  codigo: string;
  trabajaDesde: string | null;
  terminoEl: string | null;
}

export type PersonaPorRevisar = PersonaDeAltaRapida;
