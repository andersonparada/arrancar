import { useRouter } from 'vue-router';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCultivos, type Cultivo } from '../../servicios/cultivos.api';
import { usarProductos } from '../productos/usar-productos';
import { usarEliminacion } from '../usar-eliminacion';
import { usarVariedades } from '../variedades/usar-variedades';
import { usarVentanaDeCultivos } from './usar-cultivos';

/** Eliminar el cultivo que se está viendo: confirma y, si salió bien, vuelve a la lista. */
function eliminarDesdeLaFicha(cultivo: { value: Cultivo | null }) {
  const router = useRouter();
  const { eliminar } = usarEliminacion<Cultivo>({
    descripcion: (registro) => `el cultivo «${registro.nombre}»`,
    consecuencia:
      'Se lleva sus variedades y sus productos. Si ya hay plantaciones o ciclos con él, no se podrá: inactívelo.',
    hecho: 'Cultivo eliminado.',
    eliminar: (registro) => apiCultivos.eliminar(registro.id),
    recargar: () => router.replace({ name: 'cultivos.cultivos' }).then(() => undefined),
  });
  return () => (cultivo.value ? eliminar(cultivo.value) : Promise.resolve(false));
}

/** La ficha de un cultivo: sus datos, sus variedades y sus productos, y editarlo o eliminarlo. */
export function usarFichaDeCultivo(cultivoId: string) {
  const {
    datos: cultivo,
    cargando,
    fallo,
    cargar,
  } = usarCarga(() => apiCultivos.obtener(cultivoId), null as Cultivo | null, 'No se pudo cargar el cultivo.');
  const eliminar = eliminarDesdeLaFicha(cultivo);

  return {
    cultivo,
    cargando,
    fallo,
    eliminar,
    ventana: usarVentanaDeCultivos(cargar),
    variedades: usarVariedades(cultivoId),
    productos: usarProductos(cultivoId),
  };
}
