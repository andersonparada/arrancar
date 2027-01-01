import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRecetas, type Receta } from '../../servicios/recetas.api';
import { desdeCuandoPuede } from './fechas';

const avisoDeAnterior = (fecha: string): string =>
  `La versión anterior rige desde el ${formatearFecha(fecha)}: esta solo puede regir después.`;

/** Poner en uso el borrador desde una fecha. */
export function usarPublicacion(registro: Ref<Receta | null>) {
  const { enviando, errores, enviar } = usarFormulario();
  const avisos = usarAvisos();
  const publicando = ref(false);
  const vigenteDesde = ref('');
  const ayuda = ref<string>();

  function abrir(): void {
    const { fecha, anterior } = desdeCuandoPuede(registro.value!.versiones);
    vigenteDesde.value = fecha;
    ayuda.value = anterior ? avisoDeAnterior(anterior) : undefined;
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

  return { publicando, vigenteDesde, ayuda, enviando, errores, abrir, publicar };
}
