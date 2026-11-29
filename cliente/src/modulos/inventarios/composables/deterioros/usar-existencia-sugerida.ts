import { ref, watch, type Ref } from 'vue';
import { apiExistencias, type KardexDelArticulo } from '../../servicios/existencias.api';
import type { EdicionDeDeterioro } from './edicion-de-deterioro';

/** El saldo de la empresa a la fecha: el del último renglón del kardex, o `0` si no hay renglones. */
export function saldoAlCierre(kardex: Pick<KardexDelArticulo, 'renglones'>): string {
  return kardex.renglones.at(-1)?.saldoCantidad ?? '0';
}

/**
 * Al elegir el artículo o la fecha trae su existencia en la empresa a esa fecha (el saldo del kardex, que incluye lo
 * que viaja entre bodegas) y la propone mientras el usuario no haya escrito la cantidad a mano. Es solo una ayuda: si
 * falla, el usuario escribe la cantidad.
 */
export function usarExistenciaSugerida(edicion: Ref<EdicionDeDeterioro>) {
  const existenciaAlCierre = ref<string | null>(null);
  let propuesta: string | null = null;
  watch(
    () => [edicion.value.articuloId, edicion.value.fecha] as const,
    async ([articuloId, fecha]) => {
      existenciaAlCierre.value = null;
      if (!articuloId || !fecha) return;
      try {
        const kardex = await apiExistencias.kardex(articuloId, { hasta: fecha });
        if (articuloId !== edicion.value.articuloId || fecha !== edicion.value.fecha) return;
        const saldo = saldoAlCierre(kardex);
        existenciaAlCierre.value = saldo;
        const actual = edicion.value.cantidadEvaluada;
        if (!actual || actual === propuesta) edicion.value.cantidadEvaluada = saldo;
        propuesta = saldo;
      } catch {
        // Sin la ayuda, se escribe la cantidad.
      }
    },
  );
  return existenciaAlCierre;
}
