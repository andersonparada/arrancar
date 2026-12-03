import { computed, onMounted, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDepositosDeEfectivo } from '../../servicios/depositos-de-efectivo.api';
import type { DepositoDeEfectivo } from '../../servicios/tipos-de-depositos';
import { paginasEnTotal } from '../filtros-de-documentos';
import { DEPOSITOS_POR_PAGINA } from './lista-de-depositos';

/** Trae una página de depósitos; si falla avisa y, sin nada que mostrar, deja el aviso de reintentar. */
function usarPaginaDeDepositos(pagina: { value: number }) {
  const avisos = usarAvisos();
  const depositos = ref<DepositoDeEfectivo[]>([]);
  const total = ref(0);
  const cargando = ref(true);
  const fallo = ref(false);

  async function cargar(): Promise<void> {
    cargando.value = true;
    try {
      const respuesta = await apiDepositosDeEfectivo.listar(pagina.value, DEPOSITOS_POR_PAGINA);
      depositos.value = respuesta.filas;
      total.value = respuesta.total;
      fallo.value = false;
    } catch (error) {
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar la lista de depósitos.');
    } finally {
      cargando.value = false;
    }
  }
  return { depositos, total, cargando, fallo, cargar };
}

/** La pantalla «Depósitos de efectivo»: la lista paginada. */
export function usarDepositos() {
  const pagina = ref(1);
  const lista = usarPaginaDeDepositos(pagina);
  watch(pagina, lista.cargar);
  onMounted(lista.cargar);
  const paginas = computed(() => paginasEnTotal(lista.total.value, DEPOSITOS_POR_PAGINA));
  return { ...lista, pagina, paginas, limite: DEPOSITOS_POR_PAGINA };
}
