import { computed, ref, watch, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDiasDeCuadrilla, type CuadrillaParaElDia } from '../../servicios/dias-de-cuadrilla.api';
import type { ConsultaDelDia, PantallaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import { hoyEnIso } from '../labores/formatos';
import { diaPropuesto, diaVacio, type DiaEnEdicion } from './edicion-del-dia';
import { porId } from './reglas-del-dia';

/** Solo se recuerda cuál se anotó la última vez; ningún dato de la empresa. */
const ULTIMA_CUADRILLA = 'arrancar.dia-de-cuadrilla';

const cuadrillaInicial = (lista: CuadrillaParaElDia[]): string | null => {
  const recordada = localStorage.getItem(ULTIMA_CUADRILLA);
  if (lista.some((c) => c.id === recordada)) return recordada;
  return lista.length === 1 ? lista[0]!.id : null;
};

/** Qué se está anotando: la cuadrilla (y con ella la finca) y la fecha. */
function usarEleccion() {
  const carga = usarCarga(
    () => apiDiasDeCuadrilla.cuadrillas(),
    [] as CuadrillaParaElDia[],
    'No se pudieron traer las cuadrillas.',
  );
  const cuadrillaId = ref<string | null>(null);
  const fecha = ref(hoyEnIso());
  watch(carga.datos, (lista) => (cuadrillaId.value ??= cuadrillaInicial(lista)));
  const cuadrilla = computed(() => carga.datos.value.find((c) => c.id === cuadrillaId.value) ?? null);
  const consulta = computed<ConsultaDelDia | null>(() =>
    cuadrilla.value && fecha.value
      ? { cuadrillaId: cuadrilla.value.id, localidadId: cuadrilla.value.localidadId, fecha: fecha.value }
      : null,
  );
  return { cuadrillas: carga.datos, cargandoCuadrillas: carga.cargando, cuadrillaId, fecha, cuadrilla, consulta };
}

interface Destino {
  pantalla: Ref<PantallaDelDia | null>;
  dia: Ref<DiaEnEdicion>;
  cargando: Ref<boolean>;
  fallo: Ref<string | null>;
}

async function traer(actual: ConsultaDelDia, destino: Destino, vigente: () => boolean): Promise<void> {
  destino.cargando.value = true;
  try {
    const traida = await apiDiasDeCuadrilla.pantalla(actual);
    if (!vigente()) return;
    localStorage.setItem(ULTIMA_CUADRILLA, actual.cuadrillaId);
    destino.dia.value = diaPropuesto(traida);
    destino.pantalla.value = traida;
  } catch (error) {
    if (vigente()) destino.fallo.value = error instanceof Error ? error.message : 'No se pudo abrir el día.';
  } finally {
    if (vigente()) destino.cargando.value = false;
  }
}

/** Trae la pantalla cada vez que cambia la elección y arma la propuesta. `antes` guarda lo que se estaba escribiendo. */
function usarPropuesta(consulta: Ref<ConsultaDelDia | null>, antes: () => Promise<void>) {
  const destino: Destino = {
    pantalla: ref(null),
    dia: ref(diaVacio()),
    cargando: ref(false),
    fallo: ref(null),
  };
  let turno = 0;

  async function cargar(): Promise<void> {
    const mio = ++turno;
    await antes();
    destino.pantalla.value = null;
    destino.fallo.value = null;
    if (consulta.value) await traer(consulta.value, destino, () => mio === turno);
  }

  watch(() => JSON.stringify(consulta.value), cargar);
  return { ...destino, recargar: cargar };
}

export function usarDiaDeCuadrilla(antes: () => Promise<void>) {
  const eleccion = usarEleccion();
  const propuesta = usarPropuesta(eleccion.consulta, antes);
  const formas = computed(() => porId(propuesta.pantalla.value?.formas ?? []));
  return { ...eleccion, ...propuesta, formas };
}
