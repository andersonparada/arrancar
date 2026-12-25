import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { enDiaMesAnio } from './subproducto-tras-cierre.js';

const diaSiguiente = (fecha: string) => new Date(Date.parse(fecha) + 86_400_000).toISOString().slice(0, 10);

export class InicioDeJornalesInvalido extends ReglaDeNegocioInfringida {
  readonly codigo = 'inicio_de_jornales_en_una_planilla_aprobada';

  constructor(hasta: string) {
    super(
      `Hay una planilla aprobada hasta el ${enDiaMesAnio(hasta)} que no dejó costo en ninguna siembra. Ponga como inicio el ${enDiaMesAnio(diaSiguiente(hasta))} o una fecha posterior.`,
    );
  }
}

/**
 * Lo aprobado antes de anotar las siembras en «El día de la cuadrilla» nunca llega a ellas: el inicio va después.
 *
 * @param inicio desde cuándo salen los jornales de Planilla; `null` si no se puso.
 * @param ultimoAprobado último día de una planilla aprobada sin costo en las siembras.
 * @throws InicioDeJornalesInvalido si el inicio cae en ese período o antes.
 */
export function exigirInicioDeJornales(inicio: string | null, ultimoAprobado: string | null): void {
  if (inicio && ultimoAprobado && inicio <= ultimoAprobado) throw new InicioDeJornalesInvalido(ultimoAprobado);
}

export class JornalesYaAnotadosEnCultivos extends ReglaDeNegocioInfringida {
  readonly codigo = 'inicio_de_jornales_con_labores_en_cultivos';

  constructor(hasta: string) {
    super(
      `Ya hay labores con jornales anotadas en Cultivos hasta el ${enDiaMesAnio(hasta)}. Si esos días ya se pagaron, ponga como inicio el ${enDiaMesAnio(diaSiguiente(hasta))} o una fecha posterior. Si solo faltan de pagar los últimos días, anule nada más las labores de esos días, guarde como inicio el primero de ellos y después anótelas en El día de la cuadrilla.`,
    );
  }
}

export class JornalesYaAnotadosEnElDia extends ReglaDeNegocioInfringida {
  readonly codigo = 'inicio_de_jornales_despues_de_lo_anotado_en_el_dia';

  constructor(desde: string) {
    super(
      `Hay labores anotadas en El día de la cuadrilla desde el ${enDiaMesAnio(desde)}, que se contarían dos veces. Deje «De Planilla» con inicio ese día o antes, o anule esos días (si su planilla ya está aprobada, anule primero la planilla).`,
    );
  }
}

/** Lo vigente de la empresa: el último jornal anotado en Cultivos y el primer día anotado en la cuadrilla. */
export interface JornalesAnotados {
  ultimoDeCultivos: string | null;
  primeroDelDia: string | null;
}

/**
 * Cada jornal se anota en un solo lado: desde el inicio no puede haber jornales de Cultivos, ni antes de él días de
 * la cuadrilla.
 *
 * @param inicio desde cuándo salen los jornales de Planilla; `null` si salen de Cultivos.
 * @throws JornalesYaAnotadosEnCultivos si Cultivos tiene jornales en el inicio o después.
 * @throws JornalesYaAnotadosEnElDia si la cuadrilla tiene labores antes del inicio, o sin inicio.
 */
export function exigirQueNoSeCuentenDosVeces(inicio: string | null, anotados: JornalesAnotados): void {
  const { ultimoDeCultivos, primeroDelDia } = anotados;
  if (inicio && ultimoDeCultivos && inicio <= ultimoDeCultivos) {
    throw new JornalesYaAnotadosEnCultivos(ultimoDeCultivos);
  }
  if (primeroDelDia && (!inicio || primeroDelDia < inicio)) throw new JornalesYaAnotadosEnElDia(primeroDelDia);
}
