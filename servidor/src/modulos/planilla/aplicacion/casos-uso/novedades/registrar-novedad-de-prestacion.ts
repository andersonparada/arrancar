import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { ConceptoNoEsDePrestacion } from '../../../dominio/errores-de-novedad.js';
import { esPrestacionAnual, periodoPropuestoDeLaPrestacion } from '../../../dominio/periodo-de-prestacion.js';
import type { NovedadDto } from '../../dto/novedad.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { RegistrarNovedades } from './registrar-novedades.js';

/** Un pago de aguinaldo o de Bono 14 tal como llega del Excel: el período puede faltar. */
export interface SolicitudDeNovedadDePrestacion {
  trabajadorId: string;
  conceptoId: string;
  fecha: string;
  monto: string;
  periodoDePrestacion?: string | null;
  observaciones?: string | null;
}

export interface DependenciasDeNovedadDePrestacion {
  consultas: Pick<ConsultasDeNovedades, 'concepto'>;
  registrar: Pick<RegistrarNovedades, 'ejecutar'>;
}

/**
 * Registra una novedad de monto de aguinaldo o de Bono 14 (la fila del Excel). Si no dice el período que paga, se
 * propone con la regla de la ley (`diseno-planilla.md` §26.7); el resto de las reglas son las de `RegistrarNovedades`.
 */
export class RegistrarNovedadDePrestacion {
  constructor(private readonly dependencias: DependenciasDeNovedadDePrestacion) {}

  /**
   * @throws RecursoNoEncontrado si el concepto no existe o el usuario no lo ve.
   * @throws ConceptoNoEsDePrestacion si el concepto no es de aguinaldo ni de Bono 14.
   * @throws Lo mismo que `RegistrarNovedades` (incluida `MontosSinPermiso`).
   */
  async ejecutar(
    operador: Operador,
    { solicitud, vista }: { solicitud: SolicitudDeNovedadDePrestacion; vista: VistaDeMontos },
  ): Promise<NovedadDto> {
    const concepto = await this.dependencias.consultas.concepto(solicitud.conceptoId);
    if (!concepto) throw new RecursoNoEncontrado('El concepto');
    if (!esPrestacionAnual(concepto.naturaleza)) throw new ConceptoNoEsDePrestacion();
    const periodoDePrestacion =
      solicitud.periodoDePrestacion || periodoPropuestoDeLaPrestacion(concepto.naturaleza, solicitud.fecha);
    const [creada] = await this.dependencias.registrar.ejecutar(operador, {
      novedades: [{ ...solicitud, clase: 'monto', periodoDePrestacion }],
      planillaId: null,
      vista,
    });
    if (!creada) throw new Error('El registro de la novedad no devolvió nada.');
    return creada;
  }
}
