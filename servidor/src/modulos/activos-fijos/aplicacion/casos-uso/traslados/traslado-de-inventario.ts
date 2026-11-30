import type { Activo } from '../../../dominio/activo.js';
import { TrasladoNoPropuesto } from '../../../dominio/errores-de-inventario.js';
import { trasladoPendienteDe } from '../../../dominio/propuestas-de-inventario.js';
import type { SolicitudDeTraslado } from '../../dto/traslado.dto.js';
import type { ConsultasInventarios } from '../../puertos/consultas-inventarios.js';

/**
 * Un traslado ligado a un inventario solo vale si el inventario está cerrado y propone llevar cada activo, que se
 * encontró en otra localidad, justo a la localidad del destino.
 * @throws TrasladoNoPropuesto si algún activo no es una propuesta de ese inventario.
 */
export async function exigirTrasladosPropuestos(
  consultas: Pick<ConsultasInventarios, 'lineaParaProponer'>,
  { solicitud, pedidos }: { solicitud: SolicitudDeTraslado; pedidos: readonly Activo[] },
): Promise<void> {
  const { inventarioId, localidadId } = solicitud;
  if (!inventarioId) return;
  for (const activo of pedidos) {
    const linea = await consultas.lineaParaProponer(inventarioId, activo.id.valor);
    const destino = linea && linea.estadoDelInventario === 'cerrado' ? trasladoPendienteDe(linea) : null;
    if (destino === null || destino !== localidadId) throw new TrasladoNoPropuesto(activo.instantanea().codigo);
  }
}
