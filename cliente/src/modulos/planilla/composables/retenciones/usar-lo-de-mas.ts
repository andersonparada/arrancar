import { ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiEmbargos } from '../../servicios/embargos.api';
import type { LineaDeMas } from '../../servicios/embargos-de-mas.tipos';
import type { Retencion } from '../../servicios/retenciones.tipos';
import { esDeEmbargo } from './grupos-de-retencion';

const PERMISOS = ['planilla.retenciones.solicitar_liberacion', 'planilla.embargos.ver', 'planilla.montos.ver'];

/** Si falla, las tarjetas no dicen nada y la ficha de cada orden lo vuelve a intentar. */
const medirTodas = (): Promise<LineaDeMas[]> =>
  apiEmbargos.todoLoRetenidoDeMas().then(
    ({ lineas }) => lineas,
    () => [],
  );

/** Lo retenido de más de las órdenes que salen en «Retenciones», por línea. Solo para quien puede pedir devolverlo. */
export function usarLoDeMas(datos: Ref<{ lineas: Retencion[] } | null>) {
  const sesion = usarSesion();
  const deMas = ref<Record<string, LineaDeMas>>({});
  let ultima = 0;

  async function medir(): Promise<void> {
    if (!PERMISOS.every((permiso) => sesion.puede(permiso))) return;
    const esta = ++ultima;
    const medidas = datos.value?.lineas.some(esDeEmbargo) ? await medirTodas() : [];
    // Una respuesta atrasada no pisa la de una lista más nueva.
    if (esta === ultima) deMas.value = Object.fromEntries(medidas.map((linea) => [linea.lineaId, linea]));
  }

  watch(datos, medir, { immediate: true });
  return { deMas };
}
