import { ClaveDeIdempotenciaReutilizada } from '../../errores-de-ventas.js';
import type { ConsultasDeVentas } from '../../puertos/puertos-de-ventas.js';

/**
 * La clave ya guardó una venta con otro contenido: el error la nombra para que quien la registró la vea en vez de cobrar
 * dos veces. Solo llega aquí quien la registró en esa caja, que es por quien se busca la clave.
 */
export async function claveConOtraVenta(
  consultas: Pick<ConsultasDeVentas, 'obtener'>,
  ventaId: string,
): Promise<never> {
  const { numero, numeroImpreso, total } = await consultas.obtener(ventaId);
  const nombre = numeroImpreso ?? String(numero);
  throw new ClaveDeIdempotenciaReutilizada(`Esta venta ya estaba guardada. Es la ${nombre}, por Q${total}.`, {
    ventaId,
    numero: nombre,
    total,
  });
}
