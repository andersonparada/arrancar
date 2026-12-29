import { onMounted, reactive } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiPartidas } from '../servicios/partidas.api';
import { filtrosDesdeLaDireccion, filtrosVacios, rangoInvertido } from './filtros-de-partidas';
import { crearPaginas } from './paginas-de-partidas';

/** La lista de partidas con filtros; «ver más» agrega la página siguiente sin perder lo que ya se ve. */
export function usarListaDePartidas() {
  const avisos = usarAvisos();
  const paginas = crearPaginas((consulta) => apiPartidas.listar(consulta), avisos.error);
  const filtros = reactive(filtrosDesdeLaDireccion(useRoute().query));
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
