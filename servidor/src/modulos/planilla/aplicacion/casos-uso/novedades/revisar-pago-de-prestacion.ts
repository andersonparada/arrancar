import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ConceptoNoEsDePrestacion, NovedadFueraDelPeriodo } from '../../../dominio/errores-de-novedad.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import { esPrestacionAnual } from '../../../dominio/periodo-de-prestacion.js';
import type { AvisoDePago, AvisosDePagoDePrestacion } from '../../avisos-de-pago-de-prestacion.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { RepositorioDePlanillas } from '../../puertos/puertos-de-planillas.js';
import { planillaExistente } from '../planillas/dependencias-de-planillas.js';

/** El pago que se está escribiendo en la pantalla. */
export interface PagoPorRevisar {
  trabajadorId: string;
  conceptoId: string;
  fecha: string;
  monto: string;
  periodoDePrestacion: string;
}

export interface DependenciasDeRevisarPago {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: Pick<ConsultasDeNovedades, 'concepto' | 'condicionDeLaFecha'>;
  planillas: RepositorioDePlanillas;
  avisos: Pick<AvisosDePagoDePrestacion, 'de'>;
}

export class RevisarPagoDePrestacion {
  constructor(private readonly dependencias: DependenciasDeRevisarPago) {}

  /**
   * Lo que conviene saber de un pago de aguinaldo o Bono 14 antes de registrarlo: los avisos del período y el de pagar de
   * más, sumando lo que se escribe. Solo consulta; ninguno impide registrar.
   * Los avisos dejan ver montos de la persona, así que antes exige que el usuario vea la planilla y a la persona en ella.
   * @throws MontosSinPermiso, RecursoNoEncontrado (también si la persona no es de las que ve en el grupo de la planilla),
   * PlanillaNoEditable, NovedadFueraDelPeriodo o ConceptoNoEsDePrestacion.
   */
  ejecutar(
    operador: Operador,
    datos: { planillaId: string; pago: PagoPorRevisar; vista: VistaDeMontos },
  ): Promise<AvisoDePago[]> {
    if (!datos.vista.verMontos) throw new MontosSinPermiso('Para revisar un pago necesita el permiso de ver montos.');
    const { unidadDeTrabajo, consultas, avisos } = this.dependencias;
    const { pago, planillaId } = datos;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.exigirPersonaDeLaPlanilla(planillaId, pago);
      const concepto = await consultas.concepto(pago.conceptoId);
      if (!concepto) throw new RecursoNoEncontrado('El concepto');
      if (!esPrestacionAnual(concepto.naturaleza)) throw new ConceptoNoEsDePrestacion();
      return avisos.de(operador, {
        prestacion: concepto.naturaleza,
        trabajadorId: pago.trabajadorId,
        fecha: pago.fecha,
        periodo: pago.periodoDePrestacion,
        planillaId,
        porRegistrar: aCentavos(pago.monto),
      });
    });
  }

  /** Las mismas reglas del registro; la persona de otro grupo responde igual que la que no existe. */
  private async exigirPersonaDeLaPlanilla(planillaId: string, pago: PagoPorRevisar): Promise<void> {
    const planilla = await planillaExistente(this.dependencias.planillas, planillaId);
    planilla.exigirBorrador();
    const { desde, hasta, grupoDePagoId }: Readonly<PropiedadesDePlanilla> = planilla.instantanea();
    if (pago.fecha < desde || pago.fecha > hasta) throw new NovedadFueraDelPeriodo();
    const condicion = await this.dependencias.consultas.condicionDeLaFecha(pago.trabajadorId, pago.fecha);
    if (condicion?.grupoDePagoId !== grupoDePagoId) throw new RecursoNoEncontrado('La persona');
  }
}
