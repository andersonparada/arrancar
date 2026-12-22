import { EmbargoActivoEnTerminacion, EmbargoConFechaFutura } from '../../../dominio/errores-de-embargo-tardio.js';
import { TrabajadorSinCondicionParaElDescuento } from '../../../dominio/errores-de-descuento.js';
import type { UbicacionDeDescuento } from '../../../dominio/descuento-programado.js';
import type {
  ConsultasDeDescuentos,
  OrdenAnteLosFiniquitos,
  RelacionAnteElEmbargo,
} from '../../puertos/puertos-de-descuentos.js';

/** No queda nada que retener: todo lo terminado se pagó antes de la orden y la persona ya no trabaja aquí. */
const soloQuedanPagados = (relaciones: readonly RelacionAnteElEmbargo[]): boolean =>
  relaciones.length > 0 && relaciones.every(({ caso }) => caso === 'pagado_con_orden_posterior');

/**
 * Todo descuento se guarda en la localidad y el grupo de la ficha de la persona, que es a donde la siguen sus descuentos
 * cuando cambia de condición: así lo ve quien calcula su planilla. La fecha de inicio no decide dónde se guarda.
 * @throws TrabajadorSinCondicionParaElDescuento si el usuario no ve la ficha o esta no tiene grupo de pago.
 */
export async function ubicacionDeLaFicha(
  consultas: ConsultasDeDescuentos,
  trabajadorId: string,
): Promise<UbicacionDeDescuento> {
  const ubicacion = await consultas.ubicacionDeLaFicha(trabajadorId);
  if (ubicacion === null) throw new TrabajadorSinCondicionParaElDescuento();
  return ubicacion;
}

/**
 * La ubicación de un descuento que no es embargo: la de la ficha, si alguna relación cubre la fecha de inicio.
 * @throws TrabajadorSinCondicionParaElDescuento
 */
export async function ubicacionDelDescuento(
  consultas: ConsultasDeDescuentos,
  datos: { trabajadorId: string; fecha: string },
): Promise<UbicacionDeDescuento> {
  const ubicacion = await ubicacionDeLaFicha(consultas, datos.trabajadorId);
  if (!(await consultas.tieneRelacionEn(datos.trabajadorId, datos.fecha))) {
    throw new TrabajadorSinCondicionParaElDescuento();
  }
  return ubicacion;
}

/**
 * La ubicación de un embargo nuevo: la de la ficha, aunque su fecha de inicio no la cubra ninguna relación. Se rechaza una
 * fecha futura sin relación y la orden notificada después del pago, sin relación vigente ni otro finiquito por pagar.
 * @throws TrabajadorSinCondicionParaElDescuento, EmbargoConFechaFutura o EmbargoActivoEnTerminacion.
 */
export async function ubicacionDelEmbargo(
  consultas: ConsultasDeDescuentos,
  orden: OrdenAnteLosFiniquitos,
): Promise<UbicacionDeDescuento> {
  const { trabajadorId, fechaDeInicio, hoy } = orden;
  const ubicacion = await ubicacionDeLaFicha(consultas, trabajadorId);
  if (fechaDeInicio > hoy && !(await consultas.tieneRelacionEn(trabajadorId, fechaDeInicio))) {
    throw new EmbargoConFechaFutura();
  }
  if (soloQuedanPagados(await consultas.finiquitosAnteElEmbargo(orden))) throw new EmbargoActivoEnTerminacion();
  return ubicacion;
}
