import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { esDeObra, type DestinoDeMovimiento } from '../../dominio/costeo/destino-de-movimiento.js';
import { CLASE_DE_COSTO_SEGUN_EL_USO } from '../../dominio/documento.js';
import type { ActivosFijosDeInventarios } from '../puertos/activos-fijos-de-inventarios.js';

/** Lo que de un reparto le toca a una salida, con el documento del reparto que lo manda. */
export interface CostoDeReparto {
  documentoId: string;
  fecha: string;
  destino: DestinoDeMovimiento;
  montoCentavos: number;
}

type Envio = Parameters<ActivosFijosDeInventarios['recibirCosto']>[1];

/** Los costos a obra juntos por reparto, activo y clase de costo. */
function agrupar(costos: readonly CostoDeReparto[]): Envio[] {
  const envios = new Map<string, Envio>();
  for (const { documentoId, fecha, destino, montoCentavos } of costos.filter((c) => esDeObra(c.destino))) {
    const activoId = destino.activoFijoId!;
    const claseDeCosto = CLASE_DE_COSTO_SEGUN_EL_USO[destino.usoDeLaObra ?? 'material_de_obra'];
    const llave = `${documentoId}|${activoId}|${claseDeCosto}`;
    const previo = envios.get(llave)?.montoCentavos ?? 0;
    const envio = { activoId, documentoDeInventarioId: documentoId, fecha, claseDeCosto };
    envios.set(llave, { ...envio, montoCentavos: previo + montoCentavos });
  }
  return [...envios.values()].filter((envio) => envio.montoCentavos !== 0);
}

/**
 * La parte de un reparto que toca una obra (§CT-INV-b.8): el activo en construcción la recibe en la misma transacción.
 * @returns los activos que ya no la admiten (en uso, dados de baja o con Activos fijos apagado).
 */
export async function llevarCostoALasObras(
  activosFijos: ActivosFijosDeInventarios,
  operador: Operador,
  costos: readonly CostoDeReparto[],
): Promise<string[]> {
  const envios = agrupar(costos);
  if (envios.length === 0) return [];
  const activos = await activosFijos.estaActivo(operador);
  const enUso = new Set<string>();
  for (const envio of envios) {
    const activo = activos ? await activosFijos.obtenerActivo(operador, envio.activoId) : null;
    if (activo?.estado === 'en_construccion') await activosFijos.recibirCosto(operador, envio);
    else enUso.add(envio.activoId);
  }
  return [...enUso];
}
