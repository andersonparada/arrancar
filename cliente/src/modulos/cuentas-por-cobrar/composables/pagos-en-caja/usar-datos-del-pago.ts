import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPagosEnCaja } from '../../servicios/pagos-en-caja.api';
import type { ClienteDeCaja, DeudaDelCliente, OpcionesDePagoEnCaja } from '../../servicios/pagos-en-caja.api';
import type { ReciboDeCobro } from '../../servicios/tipos-de-cobros';

/** El mínimo de letras que acepta la búsqueda del servidor. */
export const LETRAS_PARA_BUSCAR = 3;

const mensajeDe = (error: unknown, siNo: string): string => (error instanceof Error ? error.message : siNo);

export const usarOpcionesDelPago = () =>
  usarCarga<OpcionesDePagoEnCaja>(
    () => apiPagosEnCaja.opciones(),
    { turnos: [], medios: [], claseSugerida: null },
    'No se pudo abrir el cobro en caja.',
  );

type BuscarClientes = (texto: string) => Promise<ClienteDeCaja[]>;

interface EstadoDeBusqueda {
  texto: Ref<string>;
  resultados: Ref<ClienteDeCaja[]>;
  buscando: Ref<boolean>;
  buscado: Ref<boolean>;
}

/** La búsqueda en el servidor; lo que llega de una anterior se descarta. */
function crearBusqueda({ texto, resultados, buscando, buscado }: EstadoDeBusqueda, pedir: BuscarClientes) {
  const avisos = usarAvisos();
  let numero = 0;

  return async function buscar(): Promise<void> {
    const actual = ++numero;
    const escrito = texto.value.trim();
    buscado.value = false;
    if (escrito.length < LETRAS_PARA_BUSCAR) return void (resultados.value = []);
    buscando.value = true;
    try {
      const encontrados = await pedir(escrito);
      if (actual !== numero) return;
      resultados.value = encontrados;
      buscado.value = true;
    } catch (error) {
      if (actual === numero) avisos.error(mensajeDe(error, 'No se pudo buscar el cliente.'));
    } finally {
      if (actual === numero) buscando.value = false;
    }
  };
}

/** Busca clientes cuando se deja de escribir; cada pantalla dice con qué consulta (cada una pide su permiso). */
export function usarBusquedaDeCliente(pedir: BuscarClientes = (texto) => apiPagosEnCaja.buscarClientes(texto)) {
  const estado: EstadoDeBusqueda = { texto: ref(''), resultados: ref([]), buscando: ref(false), buscado: ref(false) };
  alDejarDeEscribir(estado.texto, crearBusqueda(estado, pedir));
  return estado;
}

/** Lo que debe el cliente elegido. */
export function usarDeudaDelCliente(clienteId: () => string | null) {
  const deuda = ref<DeudaDelCliente | null>(null);
  const cargando = ref(false);
  const fallo = ref<string | null>(null);

  async function cargar(): Promise<void> {
    const id = clienteId();
    fallo.value = null;
    if (!id) return void (deuda.value = null);
    cargando.value = true;
    try {
      const traida = await apiPagosEnCaja.deuda(id);
      if (id === clienteId()) deuda.value = traida;
    } catch (error) {
      if (id === clienteId()) fallo.value = mensajeDe(error, 'No se pudo traer lo que debe.');
    } finally {
      if (id === clienteId()) cargando.value = false;
    }
  }

  watch(clienteId, () => {
    deuda.value = null;
    void cargar();
  });
  return { deuda, cargando, fallo, cargar };
}

/** Los recibos de los pagos ya recibidos en el turno, para reimprimirlos. */
export function usarPagosDelTurno(turnoId: () => string | null) {
  const recibos: Ref<ReciboDeCobro[]> = ref([]);
  const fallo = ref(false);

  async function cargar(): Promise<void> {
    const id = turnoId();
    fallo.value = false;
    if (!id) return void (recibos.value = []);
    try {
      const traidos = await apiPagosEnCaja.delTurno(id);
      if (id === turnoId()) recibos.value = traidos;
    } catch {
      if (id === turnoId()) fallo.value = true;
    }
  }

  watch(turnoId, cargar, { immediate: true });
  return { recibos, fallo, cargar };
}
