import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDevolucionesDeObra } from '../../servicios/devoluciones-de-obra.api';
import type { Documento } from '../../servicios/documentos.api';
import {
  datosDeDevolucionDeObra,
  devolucionDeObraNueva,
  erroresDeDevolucionDeObra,
  type EdicionDeDevolucionDeObra,
} from './edicion-de-devolucion-de-obra';

/** Devolver a la bodega parte de lo que salió a una obra: abre la ventana, revisa lo escrito y lo manda. */
export function usarDevolucionDeObra(documento: Ref<Documento>, alDevolver: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeDevolucionDeObra>({ abierta: false, fecha: '', observaciones: '', renglones: [] });

  function abrir(): void {
    errores.value = {};
    edicion.value = devolucionDeObraNueva(documento.value);
  }

  async function guardar(): Promise<void> {
    errores.value = erroresDeDevolucionDeObra(edicion.value);
    if (Object.keys(errores.value).length) return;
    const datos = datosDeDevolucionDeObra(edicion.value);
    if (!(await enviar(() => apiDevolucionesDeObra.registrar(datos)))) return;
    edicion.value.abierta = false;
    avisos.exito('Devolución registrada: la mercadería volvió a la bodega y el costo del activo bajó.');
    await alDevolver();
  }

  return { edicion, enviando, errores, abrir, guardar };
}
