import { ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiVentas } from '../servicios/ventas.api';

export interface ArchivoSubido {
  archivoId: string;
  nombre: string;
}

/** El acta o la denuncia de una merma: se sube al elegirla, antes de pedir la autorización (que vence pronto). */
export function usarSoporteDeMerma() {
  const formulario = usarFormulario();
  const archivo = ref<ArchivoSubido | null>(null);

  async function subir(elegido: File): Promise<void> {
    await formulario.enviar(async () => {
      const { archivoId } = await apiVentas.subirSoporteDeMerma(elegido);
      archivo.value = { archivoId, nombre: elegido.name };
    });
  }

  const quitar = () => {
    archivo.value = null;
  };

  return { archivo, subiendo: formulario.enviando, subir, quitar };
}
