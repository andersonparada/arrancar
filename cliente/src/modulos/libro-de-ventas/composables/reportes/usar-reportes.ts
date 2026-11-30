import { computed, onMounted, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiReportes, type ClaveDeReporte, type ConsultaDeReporte } from '../../servicios/reportes.api';
import {
  consultaDe,
  opcionesDeAnio,
  opcionesDeMes,
  parametroDe,
  parametrosPorOmision,
  problemaDelReporte,
} from './datos-del-reporte';
import { tablaDe, type TablaDeReporte } from './tablas-de-reportes';

const SI_FALLA = 'No se pudo cargar el reporte.';

interface Traido {
  tabla?: TablaDeReporte;
  fallo?: string;
}

async function traer(clave: ClaveDeReporte, consulta: ConsultaDeReporte): Promise<Traido> {
  try {
    return { tabla: tablaDe(clave, (await apiReportes.obtener(clave, consulta)) as never) };
  } catch (error) {
    return { fallo: error instanceof Error ? error.message : SI_FALLA };
  }
}

/** Pide el reporte y solo entrega la respuesta si sigue siendo la última petición. */
export function usarTabla() {
  const avisos = usarAvisos();
  const tabla = ref<TablaDeReporte | null>(null);
  const cargando = ref(false);
  const fallo = ref<string | null>(null);
  let ultima = 0;

  async function cargar(clave: ClaveDeReporte, consulta: ConsultaDeReporte): Promise<void> {
    const peticion = ++ultima;
    cargando.value = true;
    const traido = await traer(clave, consulta);
    if (peticion !== ultima) return;
    tabla.value = traido.tabla ?? null;
    fallo.value = traido.fallo ?? null;
    if (traido.fallo) avisos.error(traido.fallo);
    cargando.value = false;
  }
  function olvidar(): void {
    ++ultima;
    tabla.value = null;
    fallo.value = null;
    cargando.value = false;
  }
  return { tabla, cargando, fallo, cargar, olvidar };
}

/** Baja el Excel del reporte a la vista y avisa si falla. */
function usarDescarga() {
  const avisos = usarAvisos();
  const descargando = ref(false);
  async function descargar(clave: ClaveDeReporte, consulta: ConsultaDeReporte): Promise<void> {
    descargando.value = true;
    try {
      guardarArchivo(await apiReportes.exportar(clave, consulta));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo descargar el archivo.');
    } finally {
      descargando.value = false;
    }
  }
  return { descargando, descargar };
}

/** Reporte escogido, lo que pide, la tabla traída y el Excel; al cambiar algo se vuelve a pedir. */
export function usarReportes() {
  const parametros = reactive(parametrosPorOmision(new Date()));
  const reporte = ref<ClaveDeReporte>('debito-fiscal');
  const { tabla, cargando, fallo, cargar, olvidar } = usarTabla();
  const { descargando, descargar } = usarDescarga();
  const problema = computed(() => problemaDelReporte(parametroDe(reporte.value), parametros));
  const consulta = () => consultaDe(parametroDe(reporte.value), parametros);

  function actualizar(): void {
    olvidar();
    if (!problema.value) void cargar(reporte.value, consulta());
  }
  watch([reporte, () => ({ ...parametros })], actualizar, { deep: true });
  onMounted(actualizar);

  const hoy = new Date();
  return {
    ...{ parametros, reporte, problema, tabla, cargando, fallo, descargando, reintentar: actualizar },
    opcionesDeDesde: computed(() => opcionesDeMes(hoy, parametros.desde)),
    opcionesDeHasta: computed(() => opcionesDeMes(hoy, parametros.hasta)),
    opcionesDeAnio: computed(() => opcionesDeAnio(hoy, parametros.anio)),
    exportar: () => {
      if (!problema.value) void descargar(reporte.value, consulta());
    },
  };
}
