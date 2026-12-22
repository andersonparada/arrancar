import { EmbargoActivoEnTerminacion, EmbargoConFechaFutura } from '../../../dominio/errores-de-embargo-tardio.js';
import { TrabajadorSinCondicionParaElDescuento } from '../../../dominio/errores-de-descuento.js';
import type { UbicacionDeDescuento } from '../../../dominio/descuento-programado.js';
import type {
  ConsultasDeDescuentos,
  OrdenAnteLosFiniquitos,
  RelacionAnteElEmbargo,
} from '../../puertos/puertos-de-descuentos.js';

const POR_PAGAR = ['sin_aprobar', 'por_pagar', 'por_pagar_sin_la_orden'];

/** No queda nada que retener: todo lo terminado se pagó antes de la orden y la persona ya no trabaja aquí. */
const soloQuedanPagados = (relaciones: readonly RelacionAnteElEmbargo[]): boolean =>
  relaciones.length > 0 && relaciones.every(({ caso }) => caso === 'pagado_con_orden_posterior');

/** La condición vigente a la fecha de fin de la relación; `null` si no hay o quien registra no la ve. */
const alFinDe = (
  consultas: ConsultasDeDescuentos,
  trabajadorId: string,
  relacion: RelacionAnteElEmbargo | undefined,
): Promise<UbicacionDeDescuento | null> =>
  relacion?.fechaDeFin ? consultas.ubicacionDelTrabajador(trabajadorId, relacion.fechaDeFin) : Promise.resolve(null);

/**
 * Dónde queda un embargo cuando no hay condición en su fecha de inicio: en la relación terminada con finiquito por pagar,
 * si no en la vigente, si no en la del finiquito pagado con la orden anterior y, al final, en la última que terminó.
 */
async function ubicacionFueraDeLaFecha(
  consultas: ConsultasDeDescuentos,
  orden: Pick<OrdenAnteLosFiniquitos, 'trabajadorId' | 'hoy'>,
  relaciones: readonly RelacionAnteElEmbargo[],
): Promise<UbicacionDeDescuento | null> {
  const { trabajadorId, hoy } = orden;
  const terminadas = relaciones.filter(({ caso }) => caso !== 'vigente');
  return (
    (await alFinDe(
      consultas,
      trabajadorId,
      terminadas.find(({ caso }) => POR_PAGAR.includes(caso)),
    )) ??
    (await consultas.ubicacionDeLaRelacionVigente(trabajadorId, hoy)) ??
    (await alFinDe(
      consultas,
      trabajadorId,
      terminadas.find(({ caso }) => caso === 'pagado_con_orden_anterior'),
    )) ??
    (await alFinDe(consultas, trabajadorId, terminadas[0]))
  );
}

/**
 * La ubicación de un embargo nuevo: la de la condición vigente en la fecha de inicio y, si no la hay, la que diga cómo van
 * sus finiquitos (CT arts. 96 y 97: el patrono responde por lo que debió retener). Se rechaza solo si la orden se notificó
 * después del pago, no hay relación vigente y ninguna otra terminada tiene un finiquito por pagar.
 * @throws TrabajadorSinCondicionParaElDescuento, EmbargoConFechaFutura o EmbargoActivoEnTerminacion.
 */
export async function ubicacionDelEmbargo(
  consultas: ConsultasDeDescuentos,
  orden: OrdenAnteLosFiniquitos,
): Promise<UbicacionDeDescuento> {
  const { trabajadorId, fechaDeInicio, hoy } = orden;
  if ((await consultas.terceroDelTrabajador(trabajadorId)) === null) throw new TrabajadorSinCondicionParaElDescuento();
  const enLaFecha = await consultas.ubicacionDelTrabajador(trabajadorId, fechaDeInicio);
  if (enLaFecha === null && fechaDeInicio > hoy) throw new EmbargoConFechaFutura();
  const relaciones = await consultas.finiquitosAnteElEmbargo(orden);
  if (soloQuedanPagados(relaciones)) throw new EmbargoActivoEnTerminacion();
  const ubicacion = enLaFecha ?? (await ubicacionFueraDeLaFecha(consultas, orden, relaciones));
  if (ubicacion === null) throw new TrabajadorSinCondicionParaElDescuento();
  return ubicacion;
}
