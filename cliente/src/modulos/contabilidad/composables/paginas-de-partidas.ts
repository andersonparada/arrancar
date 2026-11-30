import { ref } from 'vue';
import type { FiltrosDePartidas, PartidaEnLista } from '../servicios/partidas.api';
import { consultaDePartidas, type FiltrosEnPantalla } from './filtros-de-partidas';

type Pagina = { elementos: PartidaEnLista[]; total: number };

const estadoDePaginas = () => ({
  partidas: ref<PartidaEnLista[]>([]),
  total: ref(0),
  cargando: ref(true),
  fallo: ref(false),
});

/**
 * Trae páginas de partidas: la primera reemplaza lo que se ve y las siguientes se agregan. Cada petición lleva su turno:
 * si llega una respuesta de un turno anterior (otro filtro u otra página ya superada) se descarta.
 */
export function crearPaginas(
  listar: (consulta: FiltrosDePartidas) => Promise<Pagina>,
  avisarError: (m: string) => void,
) {
  const { partidas, total, cargando, fallo } = estadoDePaginas();
  let ultimaPeticion = 0;

  async function traer(filtros: FiltrosEnPantalla, pagina: number): Promise<void> {
    const peticion = ++ultimaPeticion;
    cargando.value = true;
    fallo.value = false;
    try {
      const resultado = await listar(consultaDePartidas(filtros, pagina));
      if (peticion !== ultimaPeticion) return;
      partidas.value = pagina === 1 ? resultado.elementos : [...partidas.value, ...resultado.elementos];
      total.value = resultado.total;
    } catch (error) {
      if (peticion !== ultimaPeticion) return;
      fallo.value = true;
      avisarError(error instanceof Error ? error.message : 'No se pudieron traer las partidas.');
    } finally {
      if (peticion === ultimaPeticion) cargando.value = false;
    }
  }
  return { partidas, total, cargando, fallo, traer };
}
