import { onMounted, ref, reactive, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import {
  apiDteRecibidos,
  type DteRecibido,
  type EstadoDeDte,
  type PaginaDeDteRecibidos,
} from '../../servicios/dte-recibidos.api';
import { anterioresPorOmision, conLasMarcasDeLaLista } from './anteriores-a-la-fecha-de-inicio';
import { hayDteCargados } from './hay-dte-cargados';
import { consultaDeLaBandeja, filtrosDeLaBandejaVacios, type FiltrosDeLaBandeja } from './datos-de-la-bandeja';

/** Lo de la página que no son filas: el total, la fecha de inicio de la empresa y cuántas anteriores quedaron ocultas. */
function usarDatosDeLaPagina() {
  const total = ref(0);
  const fechaDeInicio = ref<string | null>(null);
  const anterioresOcultos = ref(0);
  const aplicar = (respuesta: PaginaDeDteRecibidos): void => {
    total.value = respuesta.total;
    fechaDeInicio.value = respuesta.fechaDeInicio;
    anterioresOcultos.value = respuesta.anterioresOcultos;
  };
  return { total, fechaDeInicio, anterioresOcultos, aplicar };
}

/** La página pedida y, si los pendientes salen vacíos, si alguna vez se cargó un DTE. */
async function pedirPagina(estado: EstadoDeDte, consulta: ReturnType<typeof consultaDeLaBandeja>) {
  const respuesta = await apiDteRecibidos.listar(consulta);
  const hayDte = await hayDteCargados(estado, respuesta.total, () => apiDteRecibidos.listar({ limite: 1 }));
  return { ...respuesta, hayDte };
}

/** Pide la página de filas; si llegan dos respuestas, solo vale la de la última petición. */
function usarPeticionDeLaBandeja(estado: EstadoDeDte, filtros: FiltrosDeLaBandeja, pagina: { value: number }) {
  const avisos = usarAvisos();
  const filas = ref<DteRecibido[]>([]);
  const datos = usarDatosDeLaPagina();
  const hayDte = ref(false);
  const cargando = ref(true);
  let ultimaPeticion = 0;

  async function cargar(): Promise<void> {
    const peticion = ++ultimaPeticion;
    cargando.value = true;
    try {
      const respuesta = await pedirPagina(estado, consultaDeLaBandeja(estado, filtros, pagina.value));
      if (peticion !== ultimaPeticion) return;
      filas.value = respuesta.elementos;
      datos.aplicar(respuesta);
      hayDte.value = respuesta.hayDte;
    } catch (error) {
      if (peticion !== ultimaPeticion) return;
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar la bandeja.');
    }
    cargando.value = false;
  }

  return { filas, ...datos, hayDte, cargando, cargar };
}

/** Las filas de una pestaña de la bandeja: filtros, página y recarga cuando cambian. */
export function usarListaDeLaBandeja(estado: EstadoDeDte, busquedaInicial = '') {
  const filtros = reactive({ ...filtrosDeLaBandejaVacios(anterioresPorOmision(estado)), busqueda: busquedaInicial });
  const pagina = ref(1);
  const peticion = usarPeticionDeLaBandeja(estado, filtros, pagina);

  /** Pone las filas que el servidor devolvió ya cambiadas, sin volver a pedir la página. */
  const reemplazar = (cambiadas: readonly DteRecibido[]): void => {
    const porId = new Map(cambiadas.map((fila) => [fila.id, fila]));
    peticion.filas.value = peticion.filas.value.map((fila) => {
      const nueva = porId.get(fila.id);
      return nueva ? conLasMarcasDeLaLista(nueva, fila) : fila;
    });
  };

  // Cambiar un filtro vuelve a la primera página; si ya estaba en ella, recarga directo.
  alDejarDeEscribir(filtros, () => (pagina.value === 1 ? peticion.cargar() : (pagina.value = 1)));
  watch(pagina, peticion.cargar);
  onMounted(peticion.cargar);

  const quitarFiltros = (): void => {
    Object.assign(filtros, filtrosDeLaBandejaVacios(filtros.anteriores));
  };

  const verAnteriores = (ver: boolean): void => {
    filtros.anteriores = ver ? 'incluir' : 'ocultar';
  };

  return { ...peticion, filtros, pagina, reemplazar, quitarFiltros, verAnteriores };
}
