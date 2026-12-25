import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import { avisosDeReserva, type AvisoDeEmpresa } from '../dominio/avisos-patronales.js';

/** ¿Alguien eligió ya si la empresa lleva la reserva (en la empresa, la cuenta o la instalación)? */
export interface EleccionDeReserva {
  hecha(contexto: ContextoEmpresa): Promise<boolean>;
}

/** El régimen del ISR de la empresa en una fecha; `null` si no se puede saber. */
export interface RegimenDeIsrDeLaEmpresa {
  regimenIsr(contexto: ContextoEmpresa, fecha: string): Promise<{ regimenIsr: string | null } | null>;
}

interface Dependencias {
  eleccion: EleccionDeReserva;
  regimen: RegimenDeIsrDeLaEmpresa;
  reloj: Reloj;
}

/** El aviso de la reserva para indemnizaciones: nunca bloquea y deja de salir en cuanto la empresa elige un valor. */
export class AvisoDeReservaDeIndemnizacion {
  constructor(private readonly dependencias: Dependencias) {}

  async avisos(contexto: ContextoEmpresa): Promise<AvisoDeEmpresa[]> {
    const { eleccion, regimen, reloj } = this.dependencias;
    if (await eleccion.hecha(contexto)) return [];
    return avisosDeReserva(await regimen.regimenIsr(contexto, await reloj.hoy(contexto)));
  }
}
