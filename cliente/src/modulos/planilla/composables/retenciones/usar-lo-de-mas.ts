import { ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiEmbargos } from '../../servicios/embargos.api';
import type { LineaDeMas } from '../../servicios/embargos-de-mas.tipos';
import type { Retencion } from '../../servicios/retenciones.tipos';
import { esDeEmbargo } from './grupos-de-retencion';

const PERMISOS = ['planilla.retenciones.solicitar_liberacion', 'planilla.embargos.ver', 'planilla.montos.ver'];

/** Lo medido de una orden; si falla, la tarjeta no dice nada y la ficha de la orden lo vuelve a intentar. */
const medirOrden = (descuentoId: string): Promise<LineaDeMas[]> =>
  apiEmbargos.retenidoDeMas(descuentoId).then(
    ({ lineas }) => lineas,
    () => [],
  );

/** Lo retenido de más de las órdenes que salen en «Retenciones», por línea. Solo para quien puede pedir devolverlo. */
export function usarLoDeMas(datos: Ref<{ lineas: Retencion[] } | null>) {
  const sesion = usarSesion();
  const deMas = ref<Record<string, LineaDeMas>>({});

  async function medir(): Promise<void> {
    if (!PERMISOS.every((permiso) => sesion.puede(permiso))) return;
    const ordenes = new Set((datos.value?.lineas ?? []).filter(esDeEmbargo).map(({ descuentoId }) => descuentoId));
    const medidas = (await Promise.all([...ordenes].map(medirOrden))).flat();
    deMas.value = Object.fromEntries(medidas.map((linea) => [linea.lineaId, linea]));
  }

  watch(datos, medir, { immediate: true });
  return { deMas };
}
