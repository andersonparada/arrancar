import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** El evento cae antes del alta del animal o después de su baja (`diseno-ganaderia.md` §6.4). */
export class EventoFueraDeLaVida extends DatoInvalido {
  readonly codigo = 'evento_fuera_de_la_vida';
}

/** Los días entre los que el animal existió en el hato; `fechaDeBaja` es nula mientras siga en él. */
export interface VidaDelAnimal {
  fechaDeAlta: string;
  fechaDeBaja?: string | null;
}

/**
 * Un evento del animal no puede ser anterior a su alta ni posterior a su baja.
 * @throws EventoFueraDeLaVida si la fecha cae fuera de su vida en el hato.
 */
export function exigirDentroDeLaVida(fecha: string, vida: VidaDelAnimal, evento: string): void {
  if (fecha < vida.fechaDeAlta) throw new EventoFueraDeLaVida(`${evento} no puede ser anterior al alta del animal.`);
  if (vida.fechaDeBaja && fecha > vida.fechaDeBaja)
    throw new EventoFueraDeLaVida(`${evento} no puede ser posterior a la baja del animal.`);
}
