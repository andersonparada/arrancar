import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { formatearMes } from '@/modulos/core/utilidades/formato';
import { apiContraReal } from '../../servicios/contra-real.api';
import { apiPresupuestos, type Presupuesto } from '../../servicios/presupuestos.api';
import { mesSiguiente, opcionesDeMeses, sumarMeses } from '../presupuestos/meses';
import { loAparte } from './aparte';
import { seccionesDeComoVa, type Periodo } from './como-va';
import { opcionesDePresupuesto, presupuestoPorOmision } from './presupuesto-por-omision';
import { usarReporte } from './usar-reporte';

const mesDeHoy = () => sumarMeses(mesSiguiente(new Date()), -1);

/** El presupuesto que se mira: el de la dirección o el que más probablemente se quiere. */
function usarElegido() {
  const route = useRoute();
  const router = useRouter();
  const lista = usarCarga(() => apiPresupuestos.listar(), [] as Presupuesto[], 'No se pudo cargar la lista.');
  const elegido = ref<string | null>(null);
  watch(lista.datos, (presupuestos) => {
    const pedido = presupuestos.find((p) => p.id === route.query.presupuesto)?.id;
    elegido.value = pedido ?? presupuestoPorOmision(presupuestos, mesDeHoy());
  });
  watch(elegido, (presupuesto) => presupuesto && router.replace({ query: { presupuesto } }));
  return { lista, elegido };
}

function usarExcel(elegido: () => string | null) {
  const avisos = usarAvisos();
  return async (): Promise<void> => {
    const id = elegido();
    if (!id) return;
    try {
      guardarArchivo(await apiContraReal.exportar(id));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo descargar el archivo.');
    }
  };
}

/** Lo que encabeza la hoja impresa: qué presupuesto y qué meses. */
const lineasDeImpresion = (presupuesto: Presupuesto | null, periodo: Periodo): string[] => [
  opcionesDePresupuesto(presupuesto ? [presupuesto] : [])[0]?.texto ?? '',
  periodo === 'todo' ? 'Todo el presupuesto' : formatearMes(periodo),
];

/** Todo lo de «Presupuestado y gastado», para que la página solo arme. */
export function usarComoVa() {
  const { lista, elegido } = usarElegido();
  const { reporte, cargando, fallo, cargar } = usarReporte(elegido);
  const periodo = ref<Periodo>('todo');
  watch(elegido, () => (periodo.value = 'todo'));

  const presupuesto = computed(() => lista.datos.value.find((p) => p.id === elegido.value) ?? null);
  const periodos = computed(() => [
    { valor: 'todo', texto: 'Todo el presupuesto' },
    ...opcionesDeMeses(reporte.value?.meses ?? []),
  ]);
  const secciones = computed(() => (reporte.value ? seccionesDeComoVa(reporte.value, periodo.value) : []));
  const aparte = computed(() => (reporte.value ? loAparte(reporte.value, periodo.value) : []));
  const lineas = computed(() => lineasDeImpresion(presupuesto.value, periodo.value));

  return {
    ...{ elegido, periodo, presupuesto, periodos, secciones, aparte, lineas, reporte, cargar },
    opciones: computed(() => opcionesDePresupuesto(lista.datos.value)),
    cargando: computed(() => lista.cargando.value || cargando.value),
    fallo: computed(() => lista.fallo.value || fallo.value),
    sinPresupuestos: computed(() => !lista.cargando.value && !lista.fallo.value && !lista.datos.value.length),
    reintentar: () => (lista.fallo.value ? lista.cargar() : cargar()),
    exportar: usarExcel(() => elegido.value),
  };
}
