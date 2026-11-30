import { computed, onMounted, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { formatearCantidad, formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import { apiCatalogosDeParcelas, type OpcionDeCatalogo } from '../../servicios/catalogos.api';
import { apiReportesDeParcelas, type ClaveDeReporte } from '../../servicios/reportes.api';
import type { ReportesDeParcelas } from '../../servicios/tipos-de-reportes';
import { armarVista, DEFINICIONES_DE_REPORTES } from './definiciones-de-reportes';
import {
  consultaDeFiltros,
  erroresDeFiltros,
  filtrosVacios,
  lineasDeFiltros,
  opcionesDeLocalidad,
  type FiltrosDeReporte,
} from './filtros-de-reportes';
import type { Formatos } from './tipos-de-vista';

const FORMATOS: Formatos = {
  fecha: (valor) => formatearFecha(valor),
  monto: (valor, moneda) => formatearMonto(valor, moneda),
  cantidad: (valor, decimales) => formatearCantidad(valor, undefined, decimales),
  texto: (valor) => formatearTexto(valor),
};

/** Las localidades para elegir; si no se pueden traer, avisa y el filtro por localidad queda con «Todas». */
function usarLocalidades() {
  const avisos = usarAvisos();
  const localidades = ref<OpcionDeCatalogo[]>([]);
  onMounted(async () => {
    try {
      localidades.value = (await apiCatalogosDeParcelas.localidadesDeReportes()).localidades;
    } catch {
      localidades.value = [];
      avisos.error(
        'No se pudieron traer las localidades; el filtro por localidad solo ofrece «Todas». Recargue la página.',
      );
    }
  });
  return computed(() => opcionesDeLocalidad(localidades.value));
}

/** Trae el reporte y descarta la respuesta de una consulta vieja si el operador ya cambió el filtro. */
function usarConsulta<C extends ClaveDeReporte>(clave: C, filtros: FiltrosDeReporte, errores: () => boolean) {
  const avisos = usarAvisos();
  const datos = ref(null) as Ref<ReportesDeParcelas[C] | null>;
  const cargando = ref(true);
  let vuelta = 0;

  async function cargar(): Promise<void> {
    if (errores()) return;
    const mia = ++vuelta;
    cargando.value = true;
    try {
      const respuesta = await apiReportesDeParcelas.consultar(clave, consultaDeFiltros(filtros));
      if (mia === vuelta) datos.value = respuesta;
    } catch (error) {
      if (mia === vuelta) avisos.error(error instanceof Error ? error.message : 'No se pudo cargar el reporte.');
    } finally {
      if (mia === vuelta) cargando.value = false;
    }
  }

  onMounted(cargar);
  watch(filtros, cargar);
  return { datos, cargando, cargar };
}

/** Lo que se dibuja del reporte y las líneas de filtros del encabezado impreso. */
function usarVista<C extends ClaveDeReporte>(
  clave: C,
  datos: Ref<ReportesDeParcelas[C] | null>,
  filtros: FiltrosDeReporte,
) {
  const localidades = usarLocalidades();
  const vista = computed(() => (datos.value ? armarVista(clave, datos.value, FORMATOS) : null));
  const soloAsignadas = computed(() => datos.value?.soloLocalidadesAsignadas ?? false);
  const notas = computed(() => datos.value?.notas ?? []);
  const lineasImpresas = computed(() =>
    lineasDeFiltros(DEFINICIONES_DE_REPORTES[clave].campos, filtros, {
      localidades: localidades.value,
      fecha: formatearFecha,
    }),
  );
  return { localidades, vista, soloAsignadas, notas, lineasImpresas };
}

/** Un reporte de Parcelas con sus filtros, su vista lista para dibujar, su impresión y su Excel. */
export function usarReporteDeParcelas<C extends ClaveDeReporte>(clave: C) {
  const definicion = DEFINICIONES_DE_REPORTES[clave];
  const filtros = reactive<FiltrosDeReporte>(filtrosVacios(definicion.campos));
  const errores = computed(() => erroresDeFiltros(filtros));
  const { datos, cargando } = usarConsulta(clave, filtros, () => Object.keys(errores.value).length > 0);
  const { localidades, ...vistaYAvisos } = usarVista(clave, datos, filtros);
  const intercambio = usarIntercambio(apiReportesDeParcelas.intercambio(clave), async () => {});
  const exportar = (): Promise<void> => intercambio.exportar(consultaDeFiltros(filtros));
  const limpiar = (): void => {
    Object.assign(filtros, filtrosVacios(definicion.campos));
  };

  return {
    definicion,
    filtros,
    errores,
    opcionesDeLocalidades: localidades,
    cargando,
    exportar,
    limpiar,
    ...vistaYAvisos,
  };
}
