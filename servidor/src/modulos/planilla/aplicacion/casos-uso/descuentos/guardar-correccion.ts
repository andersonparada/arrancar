import type { DatosDelOficio } from '../../../dominio/embargos/datos-de-orden.js';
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

const AVISO_DEL_OFICIO: AvisoDePago = {
  codigo: 'fecha_del_oficio_por_corregir',
  detalle:
    'La fecha del oficio no se guardó: es posterior a la recepción que rige mientras otra persona autoriza la nueva. ' +
    'Corríjala cuando esté autorizada',
};

/** La fecha de oficio que tenía la orden; si no tenía ninguna (rellenada), sigue faltándole. */
function fechaDeAntes({ orden }: DescuentoDto) {
  const oficioFecha = orden?.oficioFecha ?? null;
  return { oficioFecha, sigueSinFecha: oficioFecha === null && Boolean(orden?.porCompletar) };
}

/**
 * Si la recepción queda por autorizar, rige la de antes: una fecha de oficio posterior a ella no se guarda todavía.
 */
function sinOficioPosterior(oficio: DatosDelOficio | null, { descuento, antes }: Correccion) {
  const recepcion = descuento.instantanea().fechaDeNotificacion;
  if (!oficio?.oficioFecha || !recepcion || oficio.oficioFecha <= recepcion) {
    return { oficio, avisos: [], sigueSinFecha: false };
  }
  const { oficioFecha, sigueSinFecha } = fechaDeAntes(antes);
  return { oficio: { ...oficio, oficioFecha }, avisos: [AVISO_DEL_OFICIO], sigueSinFecha };
}

/** Guarda lo que se puede y el oficio; lo que compite con otra orden queda por autorizar con su dato de antes. */
export async function guardarCorreccion(dependencias: Dependencias, correccion: Correccion): Promise<AvisoDePago[]> {
  const { descuentos, ordenes, solicitudes } = dependencias;
  const { solicitud, motivo, descuento, escrito, antes } = correccion;
  const oficio = await oficioDelEmbargo(ordenes, { descuento, solicitud, antes });
  const pedido = { descuento, antes: escrito, motivo, oficio, ordenAnterior: antes.orden ?? null };
  const { avisos, oficio: porGuardar, porCompletar } = await dejarPorAutorizar(solicitudes, pedido);
  const revisado = sinOficioPosterior(porGuardar, correccion);
  await descuentos.guardar(descuento);
  if (revisado.oficio) {
    await ordenes.corregir(antes.id, revisado.oficio, porCompletar || revisado.sigueSinFecha);
  }
  return [...avisos, ...revisado.avisos];
}
