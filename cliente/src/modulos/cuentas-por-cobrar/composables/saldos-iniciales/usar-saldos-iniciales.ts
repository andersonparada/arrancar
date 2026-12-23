import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiSaldosIniciales } from '../../servicios/saldos-iniciales.api';
import type { CuadreDeSaldosIniciales, PaginaDeSaldosIniciales } from '../../servicios/tipos-de-saldos-iniciales';
import { usarClientesDelCobro } from '../cobros/usar-datos-del-cobro';
import { motivoDeSoloLectura } from './estado-de-la-carga';
import { usarEliminarSaldo } from './usar-eliminar-saldo';
import { usarVentanaDeSaldoInicial } from './usar-ventana-de-saldo-inicial';

export const SALDOS_POR_PAGINA = 50;

const traer = (clienteId: string | null, pagina: number) => {
  const consulta = { pagina, limite: SALDOS_POR_PAGINA };
  return Promise.all([
    apiSaldosIniciales.listar(clienteId ? { ...consulta, clienteId } : consulta),
    apiSaldosIniciales.cuadre(),
  ]);
};

/** La página pedida y el cuadre; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticion(clienteId: Ref<string | null>, pagina: Ref<number>) {
  const avisos = usarAvisos();
  const datos = ref<PaginaDeSaldosIniciales | null>(null);
  const cuadre = ref<CuadreDeSaldosIniciales | null>(null);
  const cargando = ref(true);
  const fallo = ref(false);
  let ultima = 0;
  async function cargar(): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    try {
      const [lista, resumen] = await traer(clienteId.value, pagina.value);
      if (peticion !== ultima) return;
      [datos.value, cuadre.value, fallo.value] = [lista, resumen, false];
    } catch (error) {
      if (peticion !== ultima) return;
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudieron traer los saldos iniciales.');
    }
    cargando.value = false;
  }
  return { datos, cuadre, cargando, fallo, cargar };
}

/** Qué se puede hacer: con la cartera encendida y la carga abierta. */
function usarReglasDeLaCarga(datos: Ref<PaginaDeSaldosIniciales | null>) {
  const sesion = usarSesion();
  const cartera = computed(() => sesion.config('cuentas-por-cobrar.funciones.cartera', false));
  const motivo = computed(() => (datos.value ? motivoDeSoloLectura(datos.value.carga, cartera.value) : null));
  const sePuedeCargar = computed(() => !!datos.value && !motivo.value);
  return { cartera, motivo, sePuedeCargar };
}

/** La pantalla «Saldos iniciales de clientes»: la lista, el cuadre, qué se puede hacer y el Excel. */
export function usarSaldosIniciales() {
  const clienteId = ref<string | null>(null);
  const pagina = ref(1);
  const peticion = usarPeticion(clienteId, pagina);
  watch(clienteId, () => (pagina.value === 1 ? peticion.cargar() : (pagina.value = 1)));
  watch(pagina, peticion.cargar);
  onMounted(peticion.cargar);
  const clientes = usarClientesDelCobro();
  const fechaDeInicio = () => peticion.datos.value?.carga.fechaDeInicio ?? '';
  return {
    ...peticion,
    ...usarReglasDeLaCarga(peticion.datos),
    clienteId,
    pagina,
    clientes,
    paginas: computed(() => Math.max(1, Math.ceil((peticion.datos.value?.total ?? 0) / SALDOS_POR_PAGINA))),
    ventana: usarVentanaDeSaldoInicial({ fechaDeInicio, clientes: clientes.clientes, recargar: peticion.cargar }),
    eliminar: usarEliminarSaldo(peticion.cargar),
    intercambio: usarIntercambio(apiSaldosIniciales.intercambio, peticion.cargar),
  };
}
