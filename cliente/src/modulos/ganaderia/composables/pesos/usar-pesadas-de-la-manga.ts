import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPesajes, type Pesaje } from '../../servicios/pesajes.api';
import { rotuloDeAnimalEnManga, type PesadaCapturada } from './captura-de-manga';

/** Un pesaje del servidor, como lo muestra la lista de la manga. */
export const pesadaDelPesaje = (pesaje: Pesaje, rotulo?: string): PesadaCapturada => ({
  pesajeId: pesaje.id,
  animalId: pesaje.animalId,
  rotulo: rotulo ?? rotuloDeAnimalEnManga({ id: pesaje.animalId, arete: pesaje.arete, nombre: null }),
  pesoKg: Number(pesaje.pesoKg),
});

/** Lo ya pesado en la manga: lo más reciente arriba, con «Deshacer» para quitar un pesaje anotado por error. */
export function usarPesadasDeLaManga() {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();
  const pesadas = ref<PesadaCapturada[]>([]);

  const agregar = (pesada: PesadaCapturada): void => {
    pesadas.value = [pesada, ...pesadas.value];
  };

  /** Recupera lo que ya se pesó en la jornada (al volver a abrir la pantalla a medio camino). */
  async function recuperar(jornadaId: string): Promise<void> {
    try {
      const pesajes = await apiPesajes.listar({ jornadaId });
      pesadas.value = pesajes.map((pesaje) => pesadaDelPesaje(pesaje));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo recuperar lo pesado en esta manga.');
    }
  }

  async function deshacer(pesada: PesadaCapturada): Promise<void> {
    if (!(await enviar(() => apiPesajes.eliminar(pesada.pesajeId)))) return;
    pesadas.value = pesadas.value.filter((candidata) => candidata.pesajeId !== pesada.pesajeId);
    avisos.exito(`Se deshizo el pesaje de ${pesada.rotulo}.`);
  }

  return { pesadas, agregar, recuperar, deshacer };
}
