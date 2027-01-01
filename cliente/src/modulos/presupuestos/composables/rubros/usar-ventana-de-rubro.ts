import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';
import { datosDeRubro, edicionDe, siguienteOrden, type EdicionDeRubro } from './edicion-de-rubro';

const guardarRubro = (edicion: EdicionDeRubro) =>
  edicion.id ? apiRubros.actualizar(edicion.id, datosDeRubro(edicion)) : apiRubros.crear(datosDeRubro(edicion));

/** La ventana de un rubro: la usan la lista de rubros y «Nuevo rubro» dentro del presupuesto. */
export function usarVentanaDeRubro(alGuardar: (rubro: Rubro) => Promise<unknown>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeRubro>({ ...edicionDe(), abierta: false });

  function abrir(rubro?: Rubro, existentes: readonly Rubro[] = []): void {
    edicion.value = edicionDe(rubro);
    if (!rubro) edicion.value.orden = siguienteOrden(existentes);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    let guardado: Rubro | null = null;
    const aceptado = await enviar(async () => (guardado = await guardarRubro(edicion.value)));
    if (!aceptado || !guardado) return;
    avisos.exito(esNuevo ? 'Rubro registrado.' : 'Rubro actualizado.');
    edicion.value.abierta = false;
    await alGuardar(guardado);
  }

  return { edicion, enviando, errores, abrir, guardar };
}
