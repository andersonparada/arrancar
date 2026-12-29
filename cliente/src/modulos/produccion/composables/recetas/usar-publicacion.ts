import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRecetas, type Receta } from '../../servicios/recetas.api';
import { hoyEnIso } from './fechas';

/** Poner en uso el borrador desde una fecha. */
export function usarPublicacion(registro: Ref<Receta | null>) {
  const { enviando, errores, enviar } = usarFormulario();
  const avisos = usarAvisos();
  const publicando = ref(false);
  const vigenteDesde = ref('');

  function abrir(): void {
    vigenteDesde.value = hoyEnIso();
    errores.value = {};
    publicando.value = true;
  }

  async function publicar(): Promise<void> {
    const publicada = await enviar(async () => {
      const receta = await apiRecetas.publicar(registro.value!.id, vigenteDesde.value);
      receta.avisos?.forEach((aviso) => avisos.info(aviso));
      registro.value = receta;
    });
    if (!publicada) return;
    publicando.value = false;
    avisos.exito('La receta ya está en uso.');
  }

  return { publicando, vigenteDesde, enviando, errores, abrir, publicar };
}
