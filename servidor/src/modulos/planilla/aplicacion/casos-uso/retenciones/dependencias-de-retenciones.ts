import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import { PagoFueraDeAlcance } from '../../../dominio/pagos/errores-de-pago.js';
import type { PagoRegistrado, RepositorioDePagosDeRetenciones } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import type { RepositorioDePlanillas } from '../../puertos/puertos-de-planillas.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { DependenciasDeEmbargos } from '../embargos/dependencias-de-embargos.js';
import type { DependenciasDeTraslados } from '../embargos/medir-reasignable.js';
import type { DependenciasDeLaLista } from './listar-retenciones-por-entregar.js';

/** Lo que usan los casos de uso que mueven el dinero retenido. */
export interface DependenciasDeRetenciones extends DependenciasDeLaLista {
  pagos: RepositorioDePagosDeRetenciones;
  auditoria: Auditoria;
  correlativos: Pick<Correlativos, 'siguiente'>;
  periodos: PeriodosContables;
  bancos: OrdenesABancos;
  operaciones: RegistroDeOperaciones;
  planillas: RepositorioDePlanillas;
  eventos: PublicadorEventos;
  /** Con lo que se vuelve a medir un traslado antes de pagarlo. */
  traslados: DependenciasDeTraslados & Pick<DependenciasDeEmbargos, 'resoluciones'>;
}

export const RECURSO_DE_PAGOS_DE_RETENCIONES = 'planilla.pagos-de-retenciones';

/** El pago que quien pregunta puede ver: el de un embargo pide verlos. @throws RecursoNoEncontrado */
export async function pagoVisible(
  pagos: RepositorioDePagosDeRetenciones,
  { id, vista }: { id: string; vista: VistaDeDescuentos },
): Promise<PagoRegistrado> {
  const pago = await pagos.porId(id);
  if (!pago || (pago.deEmbargo && !vista.verEmbargos)) throw new RecursoNoEncontrado('El pago');
  return pago;
}

/** Anular un pago o anotar su comprobante exigen ver todas sus líneas. @throws PagoFueraDeAlcance */
export function exigirPagoCompleto({ incompleto }: PagoRegistrado): void {
  if (incompleto) throw new PagoFueraDeAlcance();
}
