import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LibroDeExcel } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import type { PlanillaDto, VistaDeMontos } from '../../dto/planilla.dto.js';
import type { PlanillaParaImprimir } from '../../dto/impresion.dto.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import type {
  ConsultasParaImprimir,
  EmisionesDeConstancia,
  GeneradorDePdfDeRecibos,
} from '../../puertos/puertos-de-impresion.js';
import type { IdentidadDeLaEmpresa, PoliticasDeImpresion } from '../../puertos/puertos-de-impresion.js';
import type { RepositorioGruposDePago } from '../../puertos/repositorio-grupos-de-pago.js';
import type { ConsultasDePlanillas } from '../../puertos/puertos-de-planillas.js';
import type { ConsultasDeRecibos } from '../../puertos/puertos-de-recibos.js';
import { grupoExistente } from '../planillas/dependencias-de-planillas.js';

/** Lo que usan los casos de uso que imprimen recibos y arman el reporte de una planilla. */
export interface DependenciasDeImpresion {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDePlanillas;
  grupos: RepositorioGruposDePago;
  impresion: ConsultasParaImprimir;
  politicas: PoliticasDeImpresion;
  empresa: IdentidadDeLaEmpresa;
  generador: GeneradorDePdfDeRecibos;
  excel: Pick<LibroDeExcel, 'escribirVarias'>;
  /** El detalle de las prestaciones de un finiquito (constancia de liquidación). */
  computos: Pick<ConsultasDeRecibos, 'computosDeFiniquito'>;
  /** La primera emisión de cada constancia aprobada y el conteo de sus impresiones. */
  emisiones: EmisionesDeConstancia;
  auditoria: Auditoria;
}

/** Los recibos y el reporte llevan dinero de las personas: exigen ver montos (§10.1). @throws MontosSinPermiso */
export function exigirMontosParaImprimir(vista: VistaDeMontos): void {
  if (!vista.verMontos) {
    throw new MontosSinPermiso(
      'Para imprimir recibos o ver el reporte de la planilla necesita el permiso de ver montos.',
    );
  }
}

/** La planilla como la necesita un impreso: su número, su período, su estado y el nombre del grupo de pago. */
export async function planillaParaImprimir(
  dependencias: Pick<DependenciasDeImpresion, 'consultas' | 'grupos'>,
  planillaId: string,
): Promise<PlanillaParaImprimir> {
  const planilla: PlanillaDto = await dependencias.consultas.obtener(planillaId);
  const grupo = await grupoExistente(dependencias.grupos, planilla.grupoDePagoId);
  return {
    numero: planilla.numero,
    anio: planilla.anio,
    desde: planilla.desde,
    hasta: planilla.hasta,
    fechaDePago: planilla.fechaDePago,
    ...(planilla.entrega ? { entrega: planilla.entrega } : {}),
    estado: planilla.estado,
    tipo: planilla.tipo,
    grupo: grupo.instantanea().nombre,
  };
}
