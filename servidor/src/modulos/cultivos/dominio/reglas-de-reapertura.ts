import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';

/** Qué hace Cultivos cuando Activos fijos reabre un mes con cargos vigentes (`cultivos.depreciacion.al_reabrir_activos_fijos`). */
export type ModoAlReabrir = 'bloquear' | 'anular_cargos';

/** Un cargo vigente del mes que se reabre, con lo necesario para el mensaje y para saber si se puede anular. */
export interface CargoVigenteDelMes {
  cargoId: string;
  activoCodigo: string;
  activoDescripcion: string;
  localidadId: string;
  localidadNombre: string;
  cicloId: string | null;
  cicloCodigo: string | null;
  cicloEstado: string | null;
  cicloFechaDeCierre: string | null;
  montoCentavos: number;
  /** El primer reparto vigente de la bolsa que lo alcanza (`AAAA-MM-01`); solo en cargos a la bolsa. */
  repartoMes: string | null;
}

/** Reabrir el mes en Activos fijos dejaría cargada en Cultivos una depreciación que ya no existe. */
export class ReaperturaConCargosDeCultivos extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_con_cargos_de_depreciacion_de_cultivos';
}

/** `2026-02-01` → `02/2026`. */
export function mesYAnio(mes: string): string {
  return `${mes.slice(5, 7)}/${mes.slice(0, 4)}`;
}

function destinoDe(cargo: CargoVigenteDelMes): string {
  return cargo.cicloCodigo ? `ciclo ${cargo.cicloCodigo}` : 'bolsa común';
}

/** Lo que impide anular cada cargo: un ciclo cerrado o anulado, o una bolsa ya repartida. Vacío si todos se pueden anular. */
export function impedimentosParaAnular(cargos: readonly CargoVigenteDelMes[]): string[] {
  const impedimentos = new Set<string>();
  for (const cargo of cargos) {
    if (cargo.cicloEstado === 'cerrado' || cargo.cicloEstado === 'anulado') {
      const desde = cargo.cicloFechaDeCierre ? ` (cierre del ${cargo.cicloFechaDeCierre})` : '';
      impedimentos.add(
        `el ${cargo.cicloEstado === 'cerrado' ? 'cierre' : 'estado'} del ciclo ${cargo.cicloCodigo}${desde}`,
      );
    }
    if (cargo.repartoMes)
      impedimentos.add(`el reparto de la bolsa de ${cargo.localidadNombre} del mes ${mesYAnio(cargo.repartoMes)}`);
  }
  return [...impedimentos];
}

function describir(cargo: CargoVigenteDelMes, verMontos: boolean): string {
  const partes = [cargo.activoCodigo, cargo.localidadNombre, destinoDe(cargo)];
  if (verMontos) partes.push(`Q ${deCentavos(cargo.montoCentavos)}`);
  return partes.join(', ');
}

/** El mensaje del veto; sin `costos.ver` no lleva los montos. */
export function mensajeDeReaperturaVetada(entrada: {
  mes: string;
  cargos: readonly CargoVigenteDelMes[];
  verMontos: boolean;
  impedimentos: readonly string[];
  /** Con `anular_cargos`: quien reabre no puede anularlos (permiso o localidades fuera de su alcance). */
  faltaPermisoParaAnular?: boolean;
}): string {
  const { mes, cargos, verMontos, impedimentos, faltaPermisoParaAnular } = entrada;
  const lista = cargos.map((cargo) => describir(cargo, verMontos)).join('; ');
  const base =
    `Cultivos ya cargó la depreciación de ${mesYAnio(mes)} a ${cargos.length} ciclos o bolsas (${lista}). ` +
    'Anule esos cargos en Cultivos → Cargos por depreciación y vuelva a reabrir.';
  const antes = impedimentos.length > 0 ? ` Antes hay que anular ${impedimentos.join(' y ')}.` : '';
  const permiso = faltaPermisoParaAnular
    ? ' La empresa pide anularlos solos al reabrir, pero quien reabre no tiene permiso para anular esos cargos o no ve alguna de sus localidades.'
    : '';
  return `${base}${antes}${permiso}`;
}

/** El motivo con que se anula cada cargo al reabrir el mes (los cargos admiten hasta 300 caracteres). */
export function motivoDeAnulacionPorReapertura(mes: string, motivoDeLaReapertura: string): string {
  return `Depreciación de ${mesYAnio(mes)} reabierta en Activos fijos: ${motivoDeLaReapertura}`.slice(0, 300);
}
