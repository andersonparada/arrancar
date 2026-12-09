import { computed, onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiCobros } from '../../servicios/cobros.api';
import type { CobroResumen, ConsultaDeCobros } from '../../servicios/tipos-de-cobros';
import { COBROS_POR_PAGINA, consultaDeCobros, filtrosInicialesDeCobros, paginasDeCobros } from './lista-de-cobros';
import { usarDepositoDeEfectivo } from '../depositos/usar-deposito-de-efectivo';
import { usarClientesDelCobro } from './usar-datos-del-cobro';

/** Pide la página de cobros; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticionDeCobros(construirConsulta: () => ConsultaDeCobros) {
  const avisos = usarAvisos();
  const cobros = ref<CobroResumen[]>([]);
  const total = ref(0);
  const cargando = ref(true);
  const fallo = ref(false);
  let ultima = 0;

  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const pagina = await apiCobros.listar(construirConsulta());
      if (peticion !== ultima) return;
      cobros.value = pagina.filas;
      total.value = pagina.total;
      fallo.value = false;
    } catch (error) {
      if (peticion !== ultima) return;
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar la lista de cobros.');
    }
    if (peticion === ultima) cargando.value = false;
  }

  return { cobros, total, cargando, fallo, cargar };
}

/** La pantalla «Cobros»: filtros, página y recarga cuando cambian. */
export function usarCobros() {
  const sesion = usarSesion();
  const filtros = reactive(filtrosInicialesDeCobros());
  const pagina = ref(1);
  const peticion = usarPeticionDeCobros(() => consultaDeCobros(filtros, pagina.value));

  alDejarDeEscribir(filtros, () => (pagina.value === 1 ? peticion.cargar() : (pagina.value = 1)));
  watch(pagina, peticion.cargar);
  onMounted(peticion.cargar);

  return {
    ...peticion,
    deposito: usarDepositoDeEfectivo(peticion.cargar),
    filtros,
    pagina,
    clientes: usarClientesDelCobro(),
    puedeCobrar: computed(() => sesion.puede('cuentas-por-cobrar.cobros.crear')),
    paginas: computed(() => paginasDeCobros(peticion.total.value)),
    limite: COBROS_POR_PAGINA,
    quitarFiltros: () => Object.assign(filtros, filtrosInicialesDeCobros()),
  };
}
