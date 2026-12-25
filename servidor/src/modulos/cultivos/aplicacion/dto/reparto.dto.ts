import type { BaseDeReparto } from '../../dominio/reparto-de-bolsa.js';

/** Quién mira: repartir y ver repartos es dinero, y exige `cultivos.costos.ver` (S-2). */
export interface VistaDeRepartos {
  verCostos: boolean;
}

/** Una recomendación o dato que no impide repartir. */
export interface AvisoDeReparto {
  codigo:
    | 'base_fuera_de_niif'
    | 'fecha_movida_a_periodo_abierto'
    | 'reparto_manual'
    | 'divisiones_mayores_que_el_terreno'
    | 'bolsa_con_jornales_ya_anotados';
  mensaje: string;
  /** La fecha antes de moverla al primer período abierto. */
  fechaOriginal?: string;
}

/** Lo que recibe un ciclo; en la propuesta y en el reparto registrado. */
export interface LineaDeRepartoDto {
  cicloId: string;
  cicloCodigo: string;
  baseCalculada: string;
  monto: string;
}

/** Lo que el usuario confirma. Con `lineas` el reparto es manual (se audita como corrección). */
export interface SolicitudDeReparto {
  localidadId: string;
  /** El primer día del mes. */
  mes: string;
  rubroId: string;
  /** Por omisión, todo el saldo de la bolsa. */
  monto: string | null;
  /** El de diciembre que vacía la bolsa: todo va a gasto. */
  deCierre: boolean;
  lineas: Array<{ cicloId: string; monto: string }> | null;
}

export interface FiltrosDeRepartos {
  localidadId?: string;
  desde?: string;
  hasta?: string;
  incluirAnulados?: boolean;
}

/** Un reparto tal como se ve en pantalla. El dinero va como texto. */
export interface RepartoDto {
  id: string;
  localidadId: string;
  mes: string;
  fecha: string;
  base: BaseDeReparto;
  deCierre: boolean;
  rubroId: string;
  rubroNombre: string;
  monto: string;
  superficieUtilM2: string | null;
  montoNoAbsorbido: string;
  estado: 'vigente' | 'anulado';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  lineas: LineaDeRepartoDto[];
  avisos: AvisoDeReparto[];
}

/** Lo que se repartiría si se confirmara hoy: el saldo de la bolsa, la base y el reparto calculado. */
export interface PropuestaDeRepartoDto {
  localidadId: string;
  mes: string;
  fecha: string;
  base: BaseDeReparto;
  deCierre: boolean;
  saldoDeLaBolsa: string;
  monto: string;
  superficieUtilM2: string | null;
  montoNoAbsorbido: string;
  lineas: LineaDeRepartoDto[];
  avisos: AvisoDeReparto[];
}
