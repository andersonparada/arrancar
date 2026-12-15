import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDatosPatronales, type DatosPatronalesDeLaEmpresa } from '../../servicios/datos-patronales.api';
import {
  confirmacionDeLaInscripcion,
  datosPatronales,
  edicionDe,
  edicionVacia,
  type EdicionDeDatosPatronales,
} from './edicion-de-datos-patronales';

/** Guardar lo escrito: avisa de las consecuencias de dejar la empresa sin inscribir y reparte los errores por campo. */
function usarGuardado(edicion: Ref<EdicionDeDatosPatronales>, guardados: Ref<DatosPatronalesDeLaEmpresa | null>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function confirmado(): Promise<boolean> {
    const anterior = guardados.value?.registrados ? guardados.value.estadoDeInscripcion : null;
    const mensaje = confirmacionDeLaInscripcion(anterior, edicion.value.estadoDeInscripcion);
    if (mensaje === null) return true;
    return avisos.confirmar({ titulo: 'Cambiar la inscripción', mensaje, textoConfirmar: 'Guardar', peligroso: true });
  }

  async function guardar(): Promise<void> {
    if (!(await confirmado())) return;
    const guardado = await enviar(async () => {
      guardados.value = await apiDatosPatronales.guardar(datosPatronales(edicion.value));
      edicion.value = edicionDe(guardados.value);
    });
    if (guardado) avisos.exito('Datos patronales guardados.');
  }

  return { enviando, errores, guardar };
}

/** Los datos patronales de la empresa: verlos, cambiarlos y guardarlos; los avisos de la empresa vienen con ellos. */
export function usarDatosPatronales() {
  const edicion = ref<EdicionDeDatosPatronales>(edicionVacia());
  const guardados = ref<DatosPatronalesDeLaEmpresa | null>(null);

  const { cargando, fallo } = usarCarga(
    async () => {
      guardados.value = await apiDatosPatronales.obtener();
      edicion.value = edicionDe(guardados.value);
      return guardados.value;
    },
    null,
    'No se pudieron cargar los datos patronales.',
  );

  return { edicion, guardados, cargando, fallo, ...usarGuardado(edicion, guardados) };
}
