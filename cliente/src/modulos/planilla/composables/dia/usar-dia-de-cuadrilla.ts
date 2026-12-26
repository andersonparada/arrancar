import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDiasDeCuadrilla, type CuadrillaParaElDia } from '../../servicios/dias-de-cuadrilla.api';
import type { ConsultaDelDia, DiaGuardado, PantallaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import { hoyEnIso } from '../labores/formatos';
import { diaGuardadoEnEdicion, formasDelDia } from './dia-guardado';
import { tomarElDia } from './dia-por-seguir';
import { diaPropuesto, diaVacio, type DiaEnEdicion } from './edicion-del-dia';
import { hayIncompletos, porId } from './reglas-del-dia';

/** Solo se recuerda cuál se anotó la última vez; ningún dato de la empresa. */
const ULTIMA_CUADRILLA = 'arrancar.dia-de-cuadrilla';

const cuadrillaInicial = (lista: CuadrillaParaElDia[]): string | null => {
  const recordada = localStorage.getItem(ULTIMA_CUADRILLA);
  if (lista.some((c) => c.id === recordada)) return recordada;
  return lista.length === 1 ? lista[0]!.id : null;
};

/** La finca es la de la cuadrilla, salvo en el día abierto desde un enlace: ese se quedó en la finca donde se anotó. */
function consultaDeLaEleccion(
  cuadrilla: CuadrillaParaElDia,
  fecha: string,
  enlazado: DiaGuardado | null,
): ConsultaDelDia {
  const esEl = enlazado?.cuadrillaId === cuadrilla.id && enlazado.fecha === fecha;
  return { cuadrillaId: cuadrilla.id, localidadId: esEl ? enlazado.localidadId : cuadrilla.localidadId, fecha };
}

/** El día enlazado de una cuadrilla que ya no se puede elegir (se cerró): solo se puede leer. */
function usarEnlazado(carga: ReturnType<typeof usarCarga<CuadrillaParaElDia[]>>, cuadrillaId: Ref<string | null>) {
  const enlazado = shallowRef<DiaGuardado | null>(null);
  const diaCerrado = computed(() => {
    const dia = enlazado.value;
    if (!dia || dia.cuadrillaId !== cuadrillaId.value || carga.cargando.value || carga.fallo.value) return null;
    return carga.datos.value.some((c) => c.id === dia.cuadrillaId) ? null : dia;
  });
  const dejarElEnlace = () => {
    enlazado.value = null;
    cuadrillaId.value = cuadrillaInicial(carga.datos.value);
  };
  return { enlazado, diaCerrado, dejarElEnlace };
}

/** La cuadrilla y la fecha de un enlace (`?cuadrillaId=…&fecha=…`), como los de los avisos de la planilla. */
function delEnlaceDeLaRuta(): { cuadrillaId?: string; fecha?: string } {
  const { cuadrillaId, fecha } = useRoute()?.query ?? {};
  if (typeof cuadrillaId !== 'string' || typeof fecha !== 'string') return {};
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? { cuadrillaId, fecha } : {};
}

/** La última cuadrilla y hoy; lo que pida el enlace; o el día que quedó a medias cuando venció la sesión. */
function usarCuadrillaYFecha(lista: Ref<CuadrillaParaElDia[]>) {
  const pendiente = tomarElDia() ?? delEnlaceDeLaRuta();
  const cuadrillaId = ref<string | null>(null);
  const fecha = ref(pendiente?.fecha ?? hoyEnIso());
  watch(lista, (cuadrillas) => {
    const suya = cuadrillas.find((c) => c.id === pendiente?.cuadrillaId)?.id;
    cuadrillaId.value ??= suya ?? cuadrillaInicial(cuadrillas);
  });
  return { cuadrillaId, fecha };
}

/** Qué se está anotando: la cuadrilla (y con ella la finca) y la fecha. */
function usarEleccion() {
  const carga = usarCarga(
    () => apiDiasDeCuadrilla.cuadrillas(),
    [] as CuadrillaParaElDia[],
    'No se pudieron traer las cuadrillas.',
  );
  const { cuadrillaId, fecha } = usarCuadrillaYFecha(carga.datos);
  const cuadrilla = computed(() => carga.datos.value.find((c) => c.id === cuadrillaId.value) ?? null);
  const delEnlace = usarEnlazado(carga, cuadrillaId);
  const consulta = computed<ConsultaDelDia | null>(() =>
    cuadrilla.value && fecha.value
      ? consultaDeLaEleccion(cuadrilla.value, fecha.value, delEnlace.enlazado.value)
      : null,
  );
  const volverA = ({ cuadrilla: anterior, fecha: deAntes }: PantallaDelDia) => {
    cuadrillaId.value = anterior.id;
    fecha.value = deAntes;
  };
  const { datos: cuadrillas, cargando: cargandoCuadrillas, fallo: falloCuadrillas, cargar: recargarCuadrillas } = carga;
  const deLaCarga = { cuadrillas, cargandoCuadrillas, falloCuadrillas, recargarCuadrillas };
  return { ...deLaCarga, ...delEnlace, cuadrillaId, fecha, cuadrilla, consulta, volverA };
}

interface Destino {
  pantalla: Ref<PantallaDelDia | null>;
  dia: Ref<DiaEnEdicion>;
  cargando: Ref<boolean>;
  fallo: Ref<string | null>;
  /** El día que ya está anotado, para corregirlo; nulo en uno nuevo o sin permiso de verlo. */
  guardado: Ref<DiaGuardado | null>;
  veDias: boolean;
}

async function pedir(actual: ConsultaDelDia, veDias: boolean) {
  const traida = await apiDiasDeCuadrilla.pantalla(actual);
  const guardado = traida.diaId && veDias ? await apiDiasDeCuadrilla.obtener(traida.diaId) : null;
  return { traida, guardado, dia: guardado ? diaGuardadoEnEdicion(traida, guardado) : diaPropuesto(traida) };
}

async function traer(actual: ConsultaDelDia, destino: Destino, vigente: () => boolean): Promise<void> {
  destino.cargando.value = true;
  try {
    const { traida, guardado, dia } = await pedir(actual, destino.veDias);
    if (!vigente()) return;
    localStorage.setItem(ULTIMA_CUADRILLA, actual.cuadrillaId);
    destino.dia.value = dia;
    destino.guardado.value = guardado;
    destino.pantalla.value = traida;
  } catch (error) {
    if (vigente()) destino.fallo.value = error instanceof Error ? error.message : 'No se pudo abrir el día.';
  } finally {
    if (vigente()) destino.cargando.value = false;
  }
}

/** ¿La pantalla ya es la de lo elegido? Entonces no hace falta traerla. */
const esLaDe = (pantalla: PantallaDelDia | null, actual: ConsultaDelDia | null): boolean =>
  pantalla !== null &&
  actual?.cuadrillaId === pantalla.cuadrilla.id &&
  actual.localidadId === pantalla.localidadId &&
  actual.fecha === pantalla.fecha;

type Eleccion = ReturnType<typeof usarEleccion>;

/**
 * Cambia a lo elegido, guardando antes lo que se estaba escribiendo. Si `antes` responde que no se puede dejar, la
 * elección vuelve a la de la pantalla. Se ve «cargando» desde el principio para que no se escriba sobre lo viejo.
 */
function usarCambioDeDia(destino: Destino, eleccion: Eleccion, antes: () => Promise<boolean>) {
  const { consulta } = eleccion;
  let turno = 0;

  return async function cargar(forzar = false): Promise<void> {
    const mio = ++turno;
    const abierta = destino.pantalla.value;
    if (!forzar && esLaDe(abierta, consulta.value)) return void (destino.cargando.value = false);
    destino.cargando.value = true;
    const seDeja = await antes();
    if (mio !== turno) return;
    if (!seDeja && abierta) {
      destino.cargando.value = false;
      return eleccion.volverA(abierta);
    }
    destino.pantalla.value = null;
    destino.fallo.value = null;
    if (consulta.value) await traer(consulta.value, destino, () => mio === turno);
    else destino.cargando.value = false;
  };
}

/** Trae la pantalla cada vez que cambia la elección y arma la propuesta. */
function usarPropuesta(eleccion: Eleccion, antes: () => Promise<boolean>) {
  const destino: Destino = {
    pantalla: ref(null),
    dia: ref(diaVacio()),
    cargando: ref(false),
    fallo: ref(null),
    guardado: ref(null),
    veDias: usarSesion().puede('planilla.dias-de-cuadrilla.ver'),
  };
  const cargar = usarCambioDeDia(destino, eleccion, antes);
  watch(
    () => JSON.stringify(eleccion.consulta.value),
    () => cargar(),
  );
  return { ...destino, recargar: cargar };
}

export function usarDiaDeCuadrilla(antes: () => Promise<boolean>) {
  const eleccion = usarEleccion();
  const propuesta = usarPropuesta(eleccion, antes);
  const lista = computed(() => {
    const pantalla = propuesta.pantalla.value;
    return pantalla ? formasDelDia(pantalla, propuesta.guardado.value) : [];
  });
  const formas = computed(() => porId(lista.value));
  // La causa de todos vale mientras alguien la necesite: quien quede incompleto después se vuelve a preguntar.
  watch(
    () => hayIncompletos(propuesta.dia.value, formas.value),
    (hay) => !hay && (propuesta.dia.value.causaComun = null),
  );
  return { ...eleccion, ...propuesta, formas, lista };
}
