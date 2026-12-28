import { sumarDias } from '../periodos-de-planilla.js';

export interface DiasDeLaRacha {
  /** ¿Una incapacidad del IGSS anotada cubre el día? */
  anotado(dia: string): boolean;
  /** ¿Sin anotación no corta la racha? Un descanso o un asueto sin trabajo ni otra novedad. */
  puente(dia: string): boolean;
}

/**
 * Una racha de incapacidad del IGSS. La captura anota un día por cada día marcado y el domingo o el asueto suelen quedar
 * sin marcar: esos días, entre dos anotados, son de la misma incapacidad.
 */
export class RachaDelIgss {
  constructor(private readonly dias: DiasDeLaRacha) {}

  cubre(dia: string): boolean {
    if (this.dias.anotado(dia)) return true;
    if (!this.dias.puente(dia)) return false;
    return this.dias.anotado(this.vecinoFirme(dia, -1)) && this.dias.anotado(this.vecinoFirme(dia, 1));
  }

  /** ¿Antes del día no hay incapacidad de la que sea continuación? */
  empieza(dia: string): boolean {
    return !this.dias.anotado(this.vecinoFirme(dia, -1));
  }

  /** Los días seguidos de la racha desde `dia` en adelante. */
  diasDesde(dia: string): string[] {
    const dias: string[] = [];
    for (let actual = dia; this.cubre(actual); actual = sumarDias(actual, 1)) dias.push(actual);
    return dias;
  }

  /** Los días sin anotar que van entre `dia` y la siguiente anotación de la misma racha. */
  puentesDespuesDe(dia: string): string[] {
    const puentes: string[] = [];
    let actual = sumarDias(dia, 1);
    for (; !this.dias.anotado(actual) && this.dias.puente(actual); actual = sumarDias(actual, 1)) puentes.push(actual);
    return this.dias.anotado(actual) ? puentes : [];
  }

  /** El día más cercano hacia ese lado que está anotado o que corta la racha. */
  private vecinoFirme(dia: string, paso: 1 | -1): string {
    let otro = sumarDias(dia, paso);
    while (!this.dias.anotado(otro) && this.dias.puente(otro)) otro = sumarDias(otro, paso);
    return otro;
  }
}
