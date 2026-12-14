import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { PagoDePlanilla, RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { proyectarPago, proyectarRetiro, type PagoDto, type RetiroDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { DependenciasDePagos } from './dependencias-de-pagos.js';

type Lectura = Pick<DependenciasDePagos, 'pagos' | 'retiros' | 'consultas'>;

/** Un pago ya guardado tal como lo ve la pantalla, con los nombres de las personas y sin dinero si no ve montos. */
export async function fichaDelPago(
  dependencias: Lectura,
  pago: PagoDePlanilla,
  datos: { vista: VistaDeMontos; avisos?: AvisoDePago[] },
): Promise<PagoDto> {
  const nombres = await dependencias.consultas.nombresDeTrabajadores(
    pago.recibos.map(({ trabajadorId }) => trabajadorId),
  );
  return proyectarPago(pago, { nombres, ...datos });
}

/** El pago recién guardado, leído de la base. @throws RecursoNoEncontrado */
export async function fichaDelPagoPorId(
  dependencias: Lectura,
  pagoId: string,
  datos: { vista: VistaDeMontos; avisos?: AvisoDePago[] },
): Promise<PagoDto> {
  const pago = await dependencias.pagos.buscar(pagoId);
  if (!pago) throw new RecursoNoEncontrado('El pago');
  return fichaDelPago(dependencias, pago, datos);
}

/** Un retiro con lo repartido y lo disponible. */
export async function fichaDelRetiro(
  dependencias: Pick<Lectura, 'consultas'>,
  retiro: RetiroDePlanilla,
  datos: { vista: VistaDeMontos; avisos?: AvisoDePago[] },
): Promise<RetiroDto> {
  const repartidoCentavos = await dependencias.consultas.repartidoDelRetiro(retiro.id);
  return proyectarRetiro(retiro, { repartidoCentavos, ...datos });
}

/** El retiro recién guardado, leído de la base. @throws RecursoNoEncontrado */
export async function fichaDelRetiroPorId(
  dependencias: Lectura,
  retiroId: string,
  datos: { vista: VistaDeMontos; avisos?: AvisoDePago[] },
): Promise<RetiroDto> {
  const retiro = await dependencias.retiros.buscar(retiroId);
  if (!retiro) throw new RecursoNoEncontrado('El retiro');
  return fichaDelRetiro(dependencias, retiro, datos);
}
