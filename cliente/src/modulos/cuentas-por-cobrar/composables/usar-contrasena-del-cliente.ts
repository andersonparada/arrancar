import { computed, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCuentasPorCobrar, type DocumentoPorCobrar } from '../servicios/cuentas-por-cobrar.api';
import {
  datosDeContrasena,
  edicionDeContrasenaVacia,
  erroresDeContrasena,
  fechaDeHoy,
  resumenDeContrasena,
} from './reglas-de-acciones';
import { alternarSeleccion, conservarSeleccion, motivoSinCasilla, sePuedeMarcar } from './seleccion-de-documentos';

/** Las facturas marcadas de la lista: de un solo cliente, y se descarta lo que ya no está en la página. */
function usarFacturasMarcadas(documentos: Ref<DocumentoPorCobrar[]>) {
  const seleccion = ref<string[]>([]);
  const marcados = computed(() => documentos.value.filter(({ id }) => seleccion.value.includes(id)));
  watch(documentos, (lista) => {
    seleccion.value = conservarSeleccion(
      seleccion.value,
      lista.map(({ id }) => id),
    );
  });
  return {
    seleccion,
    marcados,
    puedeMarcar: (documento: DocumentoPorCobrar) => sePuedeMarcar(documento, marcados.value),
    motivoSinCasilla: (documento: DocumentoPorCobrar) => motivoSinCasilla(documento, marcados.value),
    alternar: (id: string) => (seleccion.value = alternarSeleccion(seleccion.value, id)),
    limpiar: () => (seleccion.value = []),
  };
}

/** La ventana de la contraseña: abre con la fecha de hoy y al cerrar olvida los errores. */
function usarVentanaDeContrasena(errores: Ref<Record<string, string>>) {
  const edicion = reactive(edicionDeContrasenaVacia(fechaDeHoy()));
  return {
    edicion,
    abrir: () => Object.assign(edicion, edicionDeContrasenaVacia(fechaDeHoy()), { abierta: true }),
    cerrar: () => {
      edicion.abierta = false;
      errores.value = {};
    },
  };
}

/** Las facturas marcadas de la lista y la ventana para anotarles la contraseña del cliente. */
export function usarContrasenaDelCliente(documentos: Ref<DocumentoPorCobrar[]>, alTerminar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const marcadas = usarFacturasMarcadas(documentos);
  const { edicion, abrir, cerrar } = usarVentanaDeContrasena(errores);

  async function guardar(): Promise<void> {
    errores.value = erroresDeContrasena(edicion, marcadas.marcados.value);
    if (Object.keys(errores.value).length > 0) return;
    const datos = datosDeContrasena(marcadas.seleccion.value, edicion);
    if (!(await enviar(() => apiCuentasPorCobrar.registrarContrasena(datos)))) return;
    edicion.abierta = false;
    marcadas.limpiar();
    usarAvisos().exito(datos.documentoIds.length === 1 ? 'Contraseña anotada.' : 'Contraseña anotada en las facturas.');
    await alTerminar();
  }

  return {
    ...marcadas,
    edicion,
    errores,
    enviando,
    resumen: computed(() => resumenDeContrasena(marcadas.marcados.value)),
    abrir,
    cerrar,
    guardar,
  };
}
