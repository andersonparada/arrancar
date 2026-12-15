import type { DestinoDeControl } from '../../dominio/control-lechero.js';
import type { Especie } from '../../dominio/especies.js';
import type { TurnoDeOrdeno } from '../../dominio/ordeno.js';

/** Los litros que se llevó un comprador, tal como los ven la lista y la ficha del ordeño. */
export interface EntregaDeLecheDto {
  id: string;
  compradorId: string | null;
  comprador: string;
  litros: string;
  referencia: string | null;
}

/** Un ordeño con sus destinos y sus entregas. */
export interface OrdenoDto {
  id: string;
  localidadId: string;
  fecha: string;
  especie: Especie;
  turno: TurnoDeOrdeno;
  hembrasOrdenadas: number | null;
  litrosTotales: string;
  litrosEntregados: string;
  litrosATerneros: string;
  litrosConsumoInterno: string;
  litrosDescartados: string;
  litrosMerma: string;
  observaciones: string | null;
  entregas: EntregaDeLecheDto[];
}

/** Lo que devuelve registrar o corregir un ordeño: el ordeño y los avisos que no lo bloquean (consumo gravado, retiro). */
export interface OrdenoConAvisosDto {
  ordeno: OrdenoDto;
  avisos: string[];
}

/** Una entrega pedida: con tercero, su nombre sale del tercero; sin él, `comprador` es obligatorio. */
export interface SolicitudDeEntrega {
  compradorId: string | null;
  comprador: string | null;
  litros: string;
  referencia: string | null;
}

/** Lo que se recibe para registrar o corregir un ordeño, ya validado en su forma. */
export interface SolicitudDeOrdeno {
  localidadId: string;
  fecha: string;
  especie: Especie;
  turno: TurnoDeOrdeno;
  hembrasOrdenadas: number | null;
  litrosTotales: string;
  litrosEntregados: string;
  litrosATerneros: string;
  litrosConsumoInterno: string;
  litrosDescartados: string;
  litrosMerma: string;
  observaciones: string | null;
  entregas: SolicitudDeEntrega[];
  claveDeCaptura: string | null;
}

/** Corregir un ordeño cambia cualquier dato menos su finca ni su clave de captura. */
export type SolicitudDeCorreccionDeOrdeno = Omit<SolicitudDeOrdeno, 'localidadId' | 'claveDeCaptura'>;

/** Lo que devuelve registrar un ordeño: el ordeño con sus avisos y si era el reintento de uno ya guardado. */
export interface OrdenoRegistradoDto extends OrdenoConAvisosDto {
  repetido: boolean;
}

export interface FiltroDeOrdenos {
  localidadId?: string;
  especie?: Especie;
  desde?: string;
  hasta?: string;
}

/** Un control lechero con el arete de la hembra. */
export interface ControlLecheroDto {
  id: string;
  hembraId: string;
  arete: string | null;
  fecha: string;
  litros: string;
  destino: DestinoDeControl;
  retiroForzado: boolean;
  jornadaId: string | null;
}

/** Quien acepta la responsabilidad de vender leche de una hembra en retiro (permiso `ganaderia.retiros.forzar`). */
export interface ForzadoDeRetiro {
  motivo: string;
}

/** Lo que se recibe para registrar el control de una hembra; `forzarRetiro` nunca trae `retiroForzado` (lo marca el servidor). */
export interface SolicitudDeControl {
  hembraId: string;
  fecha: string;
  litros: string;
  destino: DestinoDeControl;
  jornadaId: string | null;
  claveDeCaptura: string | null;
  forzarRetiro: ForzadoDeRetiro | null;
}

/** La serie de una jornada: hasta 1,000 controles que se guardan todos o ninguno. */
export interface SolicitudDeControlesEnSerie {
  jornadaId: string | null;
  controles: Omit<SolicitudDeControl, 'jornadaId'>[];
}

/** Lo que cambia al corregir un control. */
export interface SolicitudDeCorreccionDeControl {
  fecha: string;
  litros: string;
  destino: DestinoDeControl;
  forzarRetiro: ForzadoDeRetiro | null;
}

/** Lo que devuelve registrar un control: el control y si era el reintento de uno ya guardado. */
export interface ControlRegistradoDto {
  control: ControlLecheroDto;
  repetido: boolean;
}

export interface FiltroDeControles {
  hembraId?: string;
  localidadId?: string;
  jornadaId?: string;
  desde?: string;
  hasta?: string;
}

export interface FiltroDeBalanceDeLeche {
  desde: string;
  hasta: string;
  localidadId?: string;
  especie?: Especie;
  compradorId?: string;
  periodo: 'quincena' | 'mes';
}
