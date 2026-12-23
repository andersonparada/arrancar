import type { FiltroDeReporte, FilaDeReporte } from '../dto/reporte.dto.js';

/** Una cuadrilla de contratista con jornadas en el período, con lo que se sabe de su contratista. */
export interface ContratistaConJornadas {
  cuadrilla: string;
  desde: string;
  numeroPatronalDelContratista: string | null;
  contratoEscrito: boolean | null;
  mediosPropios: boolean | null;
  empresaDirigeElTrabajo: boolean | null;
  documentoDeCobro: 'factura' | 'factura_especial' | null;
}

export interface SinRepartirDeUnaCuadrilla {
  cuadrilla: string;
  desde: string;
  jornadas: number;
}

/** Lo que leen el reporte de cuadrillas y su parte de la contingencia, con el alcance del usuario (§39.16). */
export interface ConsultasDeReportesDeCuadrillas {
  jornadas(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  resumenPorCuadrilla(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  personasDeCadaJornada(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  contratistasConJornadas(filtro: FiltroDeReporte): Promise<ContratistaConJornadas[]>;
  /** Las propias con jornadas vigentes sin repartir hasta el corte. */
  sinRepartir(corte: string): Promise<SinRepartirDeUnaCuadrilla[]>;
}
