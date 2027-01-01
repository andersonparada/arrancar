import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { faltaElMotivo, motivoVacio } from '../compartido/motivo';

export interface PeticionDeMotivo {
  titulo: string;
  resumen: string;
  textoDelBoton: string;
  hecho: string;
  hacer: (motivo: string) => Promise<unknown>;
}

const SIN_PETICION: PeticionDeMotivo = { titulo: '', resumen: '', textoDelBoton: '', hecho: '', hacer: async () => {} };

/** Una sola ventana de motivo para todo lo que se deshace en la ficha. */
export function usarMotivoDeLaFicha(alTerminar: () => Promise<void>) {
  const edicion = ref(motivoVacio());
  const peticion = ref(SIN_PETICION);
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  function pedir(nueva: PeticionDeMotivo): void {
    peticion.value = nueva;
    errores.value = {};
    edicion.value = { abierta: true, motivo: '' };
  }

  async function guardar(): Promise<void> {
    errores.value = faltaElMotivo(edicion.value);
    if (Object.keys(errores.value).length) return;
    const { hacer, hecho } = peticion.value;
    if (!(await enviar(() => hacer(edicion.value.motivo.trim())))) return;
    edicion.value.abierta = false;
    avisos.exito(hecho);
    await alTerminar();
  }

  return { edicion, peticion, enviando, errores, pedir, guardar };
}
