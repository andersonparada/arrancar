import { onMounted, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiPartidas, type PartidaEnLista } from '../servicios/partidas.api';
import { consultaDePartidas, filtrosVacios, rangoInvertido, type FiltrosEnPantalla } from './filtros-de-partidas';

/** Trae páginas de partidas: la primera reemplaza lo que se ve y las siguientes se agregan. */
function usarPaginas() {
  const avisos = usarAvisos();
  const partidas = ref<PartidaEnLista[]>([]);
  const total = ref(0);
  const cargando = ref(true);
  const fallo = ref(false);

  async function traer(filtros: FiltrosEnPantalla, pagina: number): Promise<void> {
    cargando.value = true;
    fallo.value = false;
    try {
      const resultado = await apiPartidas.listar(consultaDePartidas(filtros, pagina));
      partidas.value = pagina === 1 ? resultado.elementos : [...partidas.value, ...resultado.elementos];
      total.value = resultado.total;
    } catch (error) {
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudieron traer las partidas.');
    } finally {
      cargando.value = false;
    }
  }
  return { partidas, total, cargando, fallo, traer };
}

/** La lista de partidas con filtros; «ver más» agrega la página siguiente sin perder lo que ya se ve. */
export function usarListaDePartidas() {
  const paginas = usarPaginas();
  const filtros = reactive(filtrosVacios());
  let pagina = 1;

  const recargar = async (): Promise<void> => {
    pagina = 1;
    if (!rangoInvertido(filtros)) await paginas.traer(filtros, pagina);
  };
  const verMas = (): Promise<void> => paginas.traer(filtros, ++pagina);
  const quitarFiltros = (): void => void Object.assign(filtros, filtrosVacios());

  alDejarDeEscribir(filtros, recargar);
  onMounted(recargar);
  return { ...paginas, filtros, verMas, quitarFiltros, recargar };
}
