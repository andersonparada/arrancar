import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { enDiaMesAnio } from './subproducto-tras-cierre.js';

const diaSiguiente = (fecha: string) => new Date(Date.parse(fecha) + 86_400_000).toISOString().slice(0, 10);

export class InicioDeJornalesInvalido extends ReglaDeNegocioInfringida {
  readonly codigo = 'inicio_de_jornales_en_una_planilla_aprobada';

  constructor(hasta: string) {
    super(
      `Hay una planilla aprobada hasta el ${enDiaMesAnio(hasta)} cuya mano de obra no llegó a las siembras. Ponga como inicio el ${enDiaMesAnio(diaSiguiente(hasta))} o una fecha posterior.`,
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
