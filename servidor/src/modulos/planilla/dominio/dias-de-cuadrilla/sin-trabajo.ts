import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { fraccion, por, type Fraccion } from '../calculo/fraccion.js';
import type { TipoDePago } from '../datos-de-puesto.js';
import { sinTrabajoNoAplica } from './errores-de-dia.js';
import { DIA_ENTERO } from './partes-del-dia.js';

/** Lo que se mira para decir «No se le dio trabajo». */
export interface PresenteSinLabor {
  nombre: string;
  situacion: string;
  /** Diezmilésimas de día. */
  parte: number;
  tipoDePago: TipoDePago;
  conLabores: boolean;
  enDescanso: boolean;
  yaMarcado: boolean;
}

/**
 * Solo de quien cobra por tarea, vino el día entero y no tiene ninguna labor (§6.5 y caso 30): los demás ya cobran su
 * jornal o su sueldo.
 * @throws DiaNoSePuedeGuardar
 */
export function exigirSinTrabajoPosible(persona: PresenteSinLabor): void {
  const { nombre } = persona;
  if (persona.yaMarcado) throw sinTrabajoNoAplica(`${nombre} ya está marcado sin trabajo ese día.`);
  if (persona.situacion !== 'presente') throw sinTrabajoNoAplica(`${nombre} no vino ese día.`);
  if (persona.tipoDePago !== 'destajo') {
    throw sinTrabajoNoAplica(`${nombre} cobra su jornal o sueldo ese día: no hace falta marcarlo.`);
  }
  if (persona.enDescanso) {
    throw sinTrabajoNoAplica('Ese día es de descanso o asueto: atienda la revisión con «Se pagó aparte».');
  }
  if (persona.conLabores || persona.parte !== DIA_ENTERO) {
    throw sinTrabajoNoAplica(`Solo se marca a quien vino el día entero y no tiene ninguna labor: revise a ${nombre}.`);
  }
}

/** El mínimo del día en la proporción de la jornada, redondeado hacia arriba al centavo. */
export function precioDelDiaSinTrabajo(minimoDiario: number, proporcion: Fraccion): string {
  const { num, den } = por(fraccion(minimoDiario), proporcion);
  return deCentavos(Number((num + den - 1n) / den));
}
