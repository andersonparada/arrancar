import type { DescuentoProgramado, PropiedadesDeDescuento } from '../../../dominio/descuento-programado.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto, SolicitudDeDescuento } from '../../dto/descuento.dto.js';
import type { RepositorioDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { RepositorioDeOrdenesDeEmbargo } from '../../puertos/puertos-de-ordenes.js';
import type { SolicitudesDeEmbargo } from '../embargos/solicitudes-de-embargo.js';
import { dejarPorAutorizar } from './correccion-por-autorizar.js';
import { oficioDelEmbargo } from './oficio-del-embargo.js';

interface Dependencias {
  descuentos: RepositorioDeDescuentos;
  ordenes: RepositorioDeOrdenesDeEmbargo;
  solicitudes: SolicitudesDeEmbargo;
}

interface Correccion {
  solicitud: SolicitudDeDescuento;
  motivo?: string | null | undefined;
  descuento: DescuentoProgramado;
  /** Lo que tenía escrito el descuento y su ficha, antes de corregirlo. */
  escrito: PropiedadesDeDescuento;
  antes: DescuentoDto;
}

/** Guarda lo que se puede y el oficio; lo que compite con otra orden queda por autorizar con su dato de antes. */
export async function guardarCorreccion(dependencias: Dependencias, correccion: Correccion): Promise<AvisoDePago[]> {
  const { descuentos, ordenes, solicitudes } = dependencias;
  const { solicitud, motivo, descuento, escrito, antes } = correccion;
  const oficio = await oficioDelEmbargo(ordenes, { descuento, solicitud, antes });
  const pedido = { descuento, antes: escrito, motivo, oficio, ordenAnterior: antes.orden ?? null };
  const { avisos, oficio: porGuardar, porCompletar } = await dejarPorAutorizar(solicitudes, pedido);
  await descuentos.guardar(descuento);
  if (porGuardar) await ordenes.corregir(antes.id, porGuardar, porCompletar);
  return avisos;
}
