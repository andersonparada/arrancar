/**
 * El reintegro que todavía no cabe en la fecha de la planilla (§43.16 F, 5b): se detiene la aprobación, pero nadie espera
 * su sueldo, porque basta anularlo, recalcular y aprobar. Quien no ve embargos recibe un texto sin nombre ni motivo.
 */
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { AvisoDePago } from './pagos/avisos-de-pago.js';

export interface PersonaConReintegroSinFecha {
  trabajadorNombre: string;
  esEmbargo: boolean;
}

const NEUTRO = 'Hay descuentos por revisar; pida a quien los administra.';

const SALIDA =
  'Anule el reintegro, vuelva a calcular y apruebe; los sueldos no tienen que esperar. El reintegro se registra después.';

const puedeNombrar = (personas: readonly PersonaConReintegroSinFecha[], verEmbargos: boolean | undefined): boolean =>
  verEmbargos === true || personas.every(({ esEmbargo }) => !esEmbargo);

export function avisosDeReintegrosSinFecha(
  personas: readonly PersonaConReintegroSinFecha[],
  verEmbargos: boolean | undefined,
): AvisoDePago[] {
  if (personas.length === 0) return [];
  if (!puedeNombrar(personas, verEmbargos)) return [{ codigo: 'descuentos_por_revisar', detalle: NEUTRO }];
  const nombres = [...new Set(personas.map(({ trabajadorNombre }) => trabajadorNombre))].join(' y ');
  const detalle = `El reintegro a ${nombres} todavía no se puede devolver en la fecha de esta planilla. ${SALIDA}`;
  return [{ codigo: 'reintegro_sin_fecha_posible', detalle }];
}

export class PlanillaConDescuentosPorRevisar extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_con_descuentos_por_revisar';

  private constructor(mensaje: string) {
    super(mensaje);
  }

  static porReintegros(
    personas: readonly PersonaConReintegroSinFecha[],
    verEmbargos: boolean | undefined,
  ): PlanillaConDescuentosPorRevisar {
    const visible = `Esta planilla lleva un reintegro que todavía no se puede devolver en esa fecha. ${SALIDA}`;
    return new PlanillaConDescuentosPorRevisar(puedeNombrar(personas, verEmbargos) ? visible : NEUTRO);
  }

  /** Aprobar: la devolución que va con la planilla ya no está de más. */
  static porDevolucion(): PlanillaConDescuentosPorRevisar {
    return new PlanillaConDescuentosPorRevisar(NEUTRO);
  }

  /** Anular: desde qué fecha sí se puede, o que todavía no. */
  static alAnular(fechaMinima: string | null): PlanillaConDescuentosPorRevisar {
    if (fechaMinima === null) {
      return new PlanillaConDescuentosPorRevisar(
        'No se puede anular todavía: parte de lo descontado ya se entregó o se devolvió. Pida a quien administra los ' +
          'descuentos que lo revise.',
      );
    }
    const [anio, mes, dia] = fechaMinima.split('-');
    return new PlanillaConDescuentosPorRevisar(
      `Esta planilla se puede anular con fecha ${dia}/${mes}/${anio} o posterior.`,
    );
  }
}
