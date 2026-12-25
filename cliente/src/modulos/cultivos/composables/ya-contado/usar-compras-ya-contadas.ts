import { reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiComprasYaContadas as api,
  type CompraYaContada,
  type FiltrosDeContadas,
} from '../../servicios/compras-ya-contadas.api';

const NINGUNA: CompraYaContada[] = [];

/** Deshacer una marca, con su motivo obligatorio. */
function usarDeshacer(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref({ abierta: false, motivo: '' });
  let elegida = '';

  function abrir(marca: CompraYaContada): void {
    elegida = marca.id;
    errores.value = {};
    edicion.value = { abierta: true, motivo: '' };
  }

  async function guardar(): Promise<void> {
    if (!(await enviar(() => api.deshacer(elegida, edicion.value.motivo.trim())))) return;
    avisos.exito('Marca deshecha: la compra volvió a la lista por asignar.');
    edicion.value.abierta = false;
    await recargar();
  }

  return reactive({ edicion, enviando, errores, abrir, guardar });
}

/** Las compras marcadas como ya contadas, según los filtros; `null` para quien no ve las asignaciones. */
export function usarComprasYaContadas(filtros: () => FiltrosDeContadas) {
  if (!usarSesion().puede('cultivos.asignaciones.ver')) return null;
  const { datos, cargar } = usarCarga(
    () => api.listar(filtros()),
    NINGUNA,
    'No se pudieron cargar las compras ya contadas.',
  );
  return reactive({ marcas: datos, cargar, deshacer: usarDeshacer(cargar) });
}

export type ComprasYaContadas = NonNullable<ReturnType<typeof usarComprasYaContadas>>;
