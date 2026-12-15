import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiAplicaciones } from '../../servicios/aplicaciones.api';
import { apiOrdenos, type Ordeno } from '../../servicios/leche.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { usarCatalogos } from '../catalogos/usar-catalogos';

/** Cuántos días atrás se listan los ordeños: lo que se corrige o se revisa de un vistazo. */
export const DIAS_DE_ORDENOS_RECIENTES = 14;

const haceDias = (dias: number): string => hoyEnIso(new Date(Date.now() - dias * 24 * 60 * 60 * 1000));

/** Cuántos animales de la finca siguen en retiro de leche (el servidor no separa por sexo); sin permiso para ver Sanidad, no se sabe (`null`). */
async function hembrasEnRetiro(localidadId: string): Promise<number | null> {
  if (!usarSesion().puede('ganaderia.sanidad.ver')) return null;
  return (await apiAplicaciones.enRetiro({ clase: 'leche', localidadId })).length;
}

/** Los ordeños de la finca elegida y cuántos animales siguen en retiro de leche; cambiar de finca vuelve a pedirlos. */
function usarOrdenosRecientes(localidadId: Ref<string | null>) {
  const ordenos = ref<Ordeno[]>([]);
  const enRetiro = ref<number | null>(null);

  async function cargar(): Promise<void> {
    const id = localidadId.value;
    if (!id) {
      ordenos.value = [];
      enRetiro.value = null;
      return;
    }
    try {
      [ordenos.value, enRetiro.value] = await Promise.all([
        apiOrdenos.listar({ localidadId: id, desde: haceDias(DIAS_DE_ORDENOS_RECIENTES) }),
        hembrasEnRetiro(id),
      ]);
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo cargar la leche de la finca.');
    }
  }

  watch(localidadId, () => {
    ordenos.value = [];
    void cargar();
  });
  return { ordenos, enRetiro, cargar };
}

/** La finca elegida para ordeñar; con una sola finca, queda elegida. */
export function usarOrdenosDeLaFinca() {
  const catalogos = usarCatalogos(['ganaderia.leche.crear', 'ganaderia.leche.editar']);
  const localidadId = ref<string | null>(null);

  watch(catalogos.fincas, (opciones) => {
    const unicas = opciones.filter((opcion) => opcion.valor !== null);
    if (unicas.length === 1 && !localidadId.value) localidadId.value = unicas[0]?.valor ?? null;
  });

  return { catalogos, localidadId, ...usarOrdenosRecientes(localidadId) };
}
