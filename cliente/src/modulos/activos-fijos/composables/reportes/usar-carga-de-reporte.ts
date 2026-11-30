import { computed, ref, type Ref } from 'vue';
import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { apiReportes } from '../../servicios/reportes.api';
import { consultaDeFiltros, errorDeFiltros } from './filtros-de-reporte';
import type { DefinicionDeReporte, FiltrosDeReporte } from './tipos-de-reporte';

interface Convertidor<T> {
  alRecibir: (datos: unknown) => T;
  vacio: T;
}

interface EstadoDeCarga<T> {
  resultado: Ref<T>;
  cargando: Ref<boolean>;
  errorDelServidor: Ref<string | null>;
  /** El número de la última consulta y su huella: lo que ya se pidió no se vuelve a pedir. */
  solicitud: number;
  huella: string;
  convertir: Convertidor<T>;
}

/** Pide el reporte y deja el resultado o el mensaje del servidor; descarta la respuesta de una consulta ya vieja. */
async function traer<T>(estado: EstadoDeCarga<T>, ruta: string, consulta: Consulta): Promise<void> {
  const { convertir } = estado;
  const solicitud = ++estado.solicitud;
  estado.cargando.value = true;
  estado.errorDelServidor.value = null;
  try {
    const datos = await apiReportes.obtener<unknown>(ruta, consulta);
    if (solicitud === estado.solicitud) estado.resultado.value = convertir.alRecibir(datos);
  } catch (error) {
    if (solicitud !== estado.solicitud) return;
    estado.resultado.value = convertir.vacio;
    estado.errorDelServidor.value = error instanceof Error ? error.message : 'No se pudo cargar el reporte.';
  } finally {
    if (solicitud === estado.solicitud) estado.cargando.value = false;
  }
}

/**
 * Trae un reporte con sus filtros. No repite una consulta idéntica a la anterior. Si el servidor rechaza el
 * reporte (un corte sin cerrar, por ejemplo), su mensaje queda a la vista junto a los filtros en vez de perderse
 * en un aviso.
 */
export function usarCargaDeReporte<T>(
  definicion: DefinicionDeReporte,
  filtros: FiltrosDeReporte,
  convertir: Convertidor<T>,
) {
  const estado: EstadoDeCarga<T> = {
    ...{ resultado: ref(convertir.vacio) as Ref<T>, cargando: ref(false), errorDelServidor: ref(null) },
    ...{ solicitud: 0, huella: '', convertir },
  };
  const errorDeLosFiltros = computed(() => errorDeFiltros(definicion, filtros));
  const cargar = async (): Promise<void> => {
    const consulta = consultaDeFiltros(filtros);
    const huella = JSON.stringify(consulta);
    if (errorDeLosFiltros.value || huella === estado.huella) return;
    estado.huella = huella;
    await traer(estado, definicion.ruta, consulta);
  };
  const { resultado, cargando, errorDelServidor } = estado;
  return { resultado, cargando, errorDelServidor, errorDeLosFiltros, cargar };
}
