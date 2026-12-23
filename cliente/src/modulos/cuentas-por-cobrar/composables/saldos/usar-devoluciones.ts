import { computed, onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiSaldos } from '../../servicios/saldos.api';
import type { ConsultaDeDevoluciones, Devolucion } from '../../servicios/tipos-de-saldos';
import { usarClientesDelCobro } from '../cobros/usar-datos-del-cobro';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { consultaDeDevoluciones, DEVOLUCIONES_POR_PAGINA, type FiltrosDeDevoluciones } from './lista-de-devoluciones';
import { usarPermisosDeSaldos } from './usar-permisos-de-saldos';

/** Pide la página de devoluciones; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticion(consulta: () => ConsultaDeDevoluciones) {
  const avisos = usarAvisos();
  const filas = ref<Devolucion[]>([]);
  const total = ref(0);
  const cargando = ref(true);
  const fallo = ref(false);
  let ultima = 0;
  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const respuesta = await apiSaldos.devoluciones(consulta());
      if (peticion !== ultima) return;
      [filas.value, total.value, fallo.value] = [respuesta.filas, respuesta.total, false];
    } catch (error) {
      if (peticion !== ultima) return;
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar las devoluciones.');
    }
    cargando.value = false;
  }
  return { filas, total, cargando, fallo, cargar };
}

/** La lista de devoluciones, con filtros y páginas. */
export function usarDevoluciones() {
  const filtros = reactive<FiltrosDeDevoluciones>({ clienteId: null, estado: '' });
  const pagina = ref(1);
  const peticion = usarPeticion(() => consultaDeDevoluciones(filtros, pagina.value));
  watch(filtros, () => (pagina.value === 1 ? peticion.cargar() : (pagina.value = 1)));
  watch(pagina, peticion.cargar);
  onMounted(peticion.cargar);
  const paginas = computed(() => Math.max(1, Math.ceil(peticion.total.value / DEVOLUCIONES_POR_PAGINA)));
  const datos = { ...peticion, filtros, pagina, paginas, limite: DEVOLUCIONES_POR_PAGINA };
  return { ...datos, permisos: usarPermisosDeSaldos(), clientes: usarClientesDelCobro() };
}

/** La ficha de una devolución y anularla. */
export function usarFichaDeDevolucion(id: () => string) {
  const carga = usarCarga<Devolucion | null>(() => apiSaldos.devolucion(id()), null, 'No se pudo traer la devolución.');
  watch(id, carga.cargar);
  const anular = usarVentanaDeAccion<{ motivo: string }, unknown>({
    inicial: () => ({ motivo: '' }),
    validar: ({ motivo }): Record<string, string> =>
      motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' },
    enviar: ({ motivo }) => apiSaldos.anularDevolucion(id(), motivo.trim()),
    exito: 'Devolución anulada.',
    alTerminar: carga.cargar,
  });
  return { ...carga, anular, permisos: usarPermisosDeSaldos() };
}
