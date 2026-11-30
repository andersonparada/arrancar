import type { Activo } from '../../../dominio/activo.js';
import { BajaInvalida } from '../../../dominio/errores-de-baja.js';
import { FaltanteNoPropuesto } from '../../../dominio/errores-de-inventario.js';
import { faltanteDe } from '../../../dominio/propuestas-de-inventario.js';
import type { SolicitudDeBaja } from '../../dto/baja.dto.js';
import type { ConsultasInventarios } from '../../puertos/consultas-inventarios.js';

/** Lo que las bajas necesitan saber del inventario que propuso el faltante. */
export type ConsultasDeInventarioParaBajas = Pick<ConsultasInventarios, 'lineaParaProponer'>;

/**
 * Una baja por faltante de inventario solo se acepta si el inventario está cerrado y propone esas unidades (o más) de
 * ese activo: la propuesta se calcula con lo que el activo tiene hoy, así que lo ya dado de baja no se cuenta dos veces.
 * @throws BajaInvalida si no se dice el inventario.
 * @throws FaltanteNoPropuesto si el inventario no propone esa baja o esa cantidad.
 */
export async function exigirFaltantePropuesto(
  consultas: ConsultasDeInventarioParaBajas,
  solicitud: SolicitudDeBaja,
  original: Activo,
): Promise<void> {
  if (solicitud.causa !== 'faltante_de_inventario') return;
  if (!solicitud.inventarioId)
    throw new BajaInvalida('Una baja por faltante de inventario se liga al inventario que la propuso.');
  const { codigo, cantidad } = original.instantanea();
  const linea = await consultas.lineaParaProponer(solicitud.inventarioId, original.id.valor);
  const propuestas = linea && linea.estadoDelInventario === 'cerrado' ? faltanteDe(linea) : 0;
  if ((solicitud.cantidad ?? cantidad) > propuestas) throw new FaltanteNoPropuesto(codigo, propuestas);
}
