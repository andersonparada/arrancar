import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  ConceptoNoEsDePrestacion,
  PagoDePrestacionRepetido,
  PagoYaRegistradoEnPlanilla,
} from '../../../dominio/errores-de-novedad.js';
import {
  esPrestacionAnual,
  periodoPropuestoDeLaPrestacion,
  type PrestacionAnual,
} from '../../../dominio/periodo-de-prestacion.js';
import type { AvisoDePago, AvisosDePagoDePrestacion } from '../../avisos-de-pago-de-prestacion.js';
import type { NovedadDto } from '../../dto/novedad.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { ConsultasDePagosDePrestacion } from '../../puertos/puertos-de-pagos-de-prestacion.js';
import type { RegistrarNovedades } from './registrar-novedades.js';

/** Un pago de aguinaldo o Bono 14 tal como llega del Excel: el período puede faltar y la planilla solo viene en lo exportado. */
export interface SolicitudDeNovedadDePrestacion {
  trabajadorId: string;
  conceptoId: string;
  fecha: string;
  monto: string;
  periodoDePrestacion?: string | null;
  observaciones?: string | null;
  /** El número de la planilla que ya tomó el pago (columna informativa de lo exportado): con él, la fila no se carga. */
  planilla?: number | null;
}

export interface PagoDePrestacionRegistrado {
  novedad: NovedadDto;
  avisos: AvisoDePago[];
}

export interface DependenciasDeNovedadDePrestacion {
  consultas: Pick<ConsultasDeNovedades, 'concepto'>;
  pagos: Pick<ConsultasDePagosDePrestacion, 'existeIgual'>;
  avisos: Pick<AvisosDePagoDePrestacion, 'de'>;
  registrar: Pick<RegistrarNovedades, 'ejecutar'>;
}

/** Hacia dónde va el pago: la planilla de la ficha y quién ve montos. */
export interface DestinoDelPago {
  solicitud: SolicitudDeNovedadDePrestacion;
  vista: VistaDeMontos;
  planillaId: string;
}

/**
 * Registra una novedad de monto de aguinaldo o de Bono 14 (la fila del Excel) en la planilla de la ficha. Si no dice el
 * período que paga, se propone con la regla de la ley (`diseno-planilla.md` §26.7); el resto de las reglas son las de
 * `RegistrarNovedades` (borrador, período y grupo de la planilla). Además rechaza los pagos repetidos y avisa del
 * anticipo, el pago tardío, el período antiguo y el pago de más; los avisos no impiden registrar.
 */
export class RegistrarNovedadDePrestacion {
  constructor(private readonly dependencias: DependenciasDeNovedadDePrestacion) {}

  /**
   * @throws RecursoNoEncontrado si el concepto no existe o el usuario no lo ve.
   * @throws ConceptoNoEsDePrestacion si el concepto no es de aguinaldo ni de Bono 14.
   * @throws PagoYaRegistradoEnPlanilla si la fila trae el número de una planilla.
   * @throws PagoDePrestacionRepetido si ya hay un pago vigente igual.
   * @throws Lo mismo que `RegistrarNovedades` (incluida `MontosSinPermiso`).
   */
  async ejecutar(operador: Operador, destino: DestinoDelPago): Promise<PagoDePrestacionRegistrado> {
    const { planilla, ...solicitud } = destino.solicitud;
    const prestacion = await this.prestacionDelConcepto(solicitud.conceptoId);
    if (typeof planilla === 'number') throw new PagoYaRegistradoEnPlanilla(planilla);
    const periodo = solicitud.periodoDePrestacion || periodoPropuestoDeLaPrestacion(prestacion, solicitud.fecha);
    const pago = { ...solicitud, periodoDePrestacion: periodo };
    if (await this.dependencias.pagos.existeIgual(pago)) throw new PagoDePrestacionRepetido();
    const novedad = await this.registrar(operador, { pago, destino });
    const avisos = await this.dependencias.avisos.de(operador, {
      prestacion,
      trabajadorId: pago.trabajadorId,
      fecha: pago.fecha,
      periodo,
      planillaId: destino.planillaId,
      yaRegistrado: aCentavos(pago.monto),
    });
    return { novedad, avisos };
  }

  private async registrar(
    operador: Operador,
    datos: { pago: Omit<SolicitudDeNovedadDePrestacion, 'planilla'>; destino: DestinoDelPago },
  ): Promise<NovedadDto> {
    const [creada] = await this.dependencias.registrar.ejecutar(operador, {
      novedades: [{ ...datos.pago, clase: 'monto' }],
      planillaId: datos.destino.planillaId,
      vista: datos.destino.vista,
    });
    if (!creada) throw new Error('El registro de la novedad no devolvió nada.');
    return creada;
  }

  private async prestacionDelConcepto(conceptoId: string): Promise<PrestacionAnual> {
    const concepto = await this.dependencias.consultas.concepto(conceptoId);
    if (!concepto) throw new RecursoNoEncontrado('El concepto');
    if (!esPrestacionAnual(concepto.naturaleza)) throw new ConceptoNoEsDePrestacion();
    return concepto.naturaleza;
  }
}
