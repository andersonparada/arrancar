import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import { InteresesApagados } from '../../../dominio/intereses/errores-de-intereses.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type {
  ConfiguracionDeIntereses,
  RegimenDeIntereses,
  RepositorioDeActivaciones,
  RepositorioDeIntereses,
  RepositorioDePactos,
} from '../../puertos/puertos-de-intereses.js';

export const RECURSO_DE_INTERESES = 'cuentas-por-cobrar.intereses';
export const RECURSO_DE_PACTOS = 'cuentas-por-cobrar.pactos-de-interes';
export const RECURSO_DE_LIQUIDACIONES = 'cuentas-por-cobrar.intereses-liquidados';

export interface DependenciasDeIntereses {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: Reloj;
  documentos: DocumentosProtegidos;
  activaciones: RepositorioDeActivaciones;
  pactos: RepositorioDePactos;
  intereses: RepositorioDeIntereses;
  configuracion: ConfiguracionDeIntereses;
  regimen: RegimenDeIntereses;
  /** Los cargos con su interés pedido en una nota de débito que todavía no se certifica. */
  notasEnTramite: { cargosConInteresEnTramite(cargoIds: readonly string[]): Promise<string[]> };
}

export async function estanEncendidos(activaciones: RepositorioDeActivaciones): Promise<boolean> {
  return (await activaciones.ultima())?.encendido ?? false;
}

/** @throws InteresesApagados si la empresa no lo ha encendido. */
export async function exigirEncendidos({ activaciones }: DependenciasDeIntereses): Promise<void> {
  if (!(await estanEncendidos(activaciones))) {
    throw new InteresesApagados('El interés por mora está apagado en esta empresa.');
  }
}

/** La fecha de corte pedida o, sin ella, la de hoy en la empresa. */
export const corteDe = (reloj: Reloj, operador: Operador, hasta: string | undefined): Promise<string> =>
  hasta ? Promise.resolve(hasta) : reloj.hoy(operador);
