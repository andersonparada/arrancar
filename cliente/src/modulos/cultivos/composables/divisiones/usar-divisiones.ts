import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Ciclo } from '../../servicios/ciclos.api';
import { apiDivisiones, type Division } from '../../servicios/divisiones.api';
import { opcionesDeDestinos } from '../siembra/opciones-de-siembra';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import { divisionesDelCiclo, mensajeDeDivision } from './divisiones-del-ciclo';
import { erroresEnPantalla } from './errores-de-division';
import {
  datosDeDivision,
  divisionCerrada,
  divisionNueva,
  exigeDestino,
  faltaElDestino,
  indicesQueSeEnvian,
  opcionesDeDestinoDelNuevo,
  type EdicionDeDivision,
} from './edicion-de-division';

/** Lo que se le dice al operador antes de deshacer una división. */
export const RESUMEN_DE_DESHACER_DIVISION =
  'El ciclo nuevo se anula, el área vuelve al ciclo de origen y el costo trasladado regresa con la fecha de hoy y al presupuesto del origen se le devuelve lo que se le rebajó. Solo se puede si el ciclo nuevo todavía no tiene labores, aplicaciones ni costos propios; si los tiene, el sistema lo dice.';

/** Lo escrito en la ventana de deshacer una división. */
export interface EdicionDeAnulacionDeDivision {
  abierta: boolean;
  motivo: string;
  division: Division | null;
}

/** Estado inicial del interruptor de copiar el presupuesto al ciclo nuevo; el operador lo cambia en cada división. */
const CLAVE_DE_COPIA_DEL_PRESUPUESTO = 'cultivos.divisiones.copiar_presupuesto_al_nuevo';

const SIN_DIVISIONES: Division[] = [];

type DestinoDelNuevo = ReturnType<typeof usarDestinosDeDivision>;

const faltaEnEl = ({ destinos, destinoExigido }: DestinoDelNuevo, { destinoId }: EdicionDeDivision) =>
  faltaElDestino(destinoId, destinos.value, destinoExigido.value);

/** Manda la división si no le falta el destino; dice lo que pasó y recarga. */
function usarGuardadoDeDivision(entrada: {
  ciclo: Ref<Ciclo | null>;
  edicion: Ref<EdicionDeDivision>;
  destino: DestinoDelNuevo;
  recargar: () => Promise<void>;
}) {
  const { ciclo, edicion, destino, recargar } = entrada;
  const [avisos, sesion] = [usarAvisos(), usarSesion()];
  const { enviando, errores: erroresDelServidor, enviar } = usarFormulario();
  const enviadas = ref<number[]>([]);
  const errores = computed(() => erroresEnPantalla(erroresDelServidor.value, enviadas.value));

  async function guardar(): Promise<void> {
    enviadas.value = indicesQueSeEnvian(edicion.value);
    erroresDelServidor.value = faltaEnEl(destino, edicion.value);
    if (!ciclo.value || Object.keys(erroresDelServidor.value).length) return;
    const hecha: { division: Division | null } = { division: null };
    const datos = datosDeDivision(edicion.value, sesion.puede('cultivos.ciclos.editar'));
    const { id } = ciclo.value;
    if (!(await enviar(async () => (hecha.division = await apiDivisiones.dividir(id, datos))))) return;
    if (hecha.division) avisos.exito(mensajeDeDivision(hecha.division, datos.copiarPresupuesto));
    edicion.value.abierta = false;
    await recargar();
  }

  return { enviando, errores, guardar, limpiar: () => (erroresDelServidor.value = {}) };
}

/** Dividir el ciclo que se está viendo; con la opción de que el servidor copie al nuevo su parte del presupuesto. */
function usarDivision(ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>, destino: DestinoDelNuevo) {
  const [sesion, { ajustes }] = [usarSesion(), usarAjustesDeSuperficie()];
  const edicion = ref<EdicionDeDivision>(divisionCerrada());
  const { limpiar, ...guardado } = usarGuardadoDeDivision({ ciclo, edicion, destino, recargar });

  function abrir(): void {
    if (!ciclo.value) return;
    limpiar();
    edicion.value = divisionNueva(ciclo.value, ajustes.value);
    edicion.value.copiarPresupuesto = sesion.config(CLAVE_DE_COPIA_DEL_PRESUPUESTO, true);
  }

  return { edicion, ...guardado, abrir, cerrar: () => (edicion.value.abierta = false) };
}

/** Deshacer una división con su motivo. */
function usarDeshacer(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnulacionDeDivision>({ abierta: false, motivo: '', division: null });

  function abrir(division: Division): void {
    errores.value = {};
    edicion.value = { abierta: true, motivo: '', division };
  }

  async function guardar(): Promise<void> {
    const { division, motivo } = edicion.value;
    if (!division) return;
    if (!(await enviar(() => apiDivisiones.anular(division.id, motivo.trim())))) return;
    avisos.exito(
      `División del ${formatearFecha(division.fecha)} deshecha: el ciclo «${division.cicloNuevoCodigo}» se anuló.`,
    );
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar, cerrar: () => (edicion.value.abierta = false) };
}

/** Los destinos del ciclo nuevo y si vale la pena decir que hay otros por activar. */
function usarDestinosDeDivision(ciclo: Ref<Ciclo | null>) {
  const sesion = usarSesion();
  const catalogos = usarCatalogosDeCultivos();
  const destinoExigido = computed(() => exigeDestino(ciclo.value, catalogos.value.cultivosConDestino));
  return {
    destinoExigido,
    destinos: computed(() =>
      opcionesDeDestinoDelNuevo(opcionesDeDestinos(catalogos.value.destinos, null), destinoExigido.value),
    ),
    /** Para la línea «Active otros en Destinos»: solo si hay alguno inactivo y puede activarlo. */
    hayDestinosPorActivar: computed(
      () => sesion.puede('cultivos.cultivos.editar') && catalogos.value.destinos.some(({ activo }) => !activo),
    ),
  };
}

/**
 * Las divisiones del ciclo que se está viendo: la lista (es dinero, solo con `costos.ver`), dividir y deshacer. Al
 * salir bien recarga la ficha y la lista.
 */
export function usarDivisiones(cicloId: string, ciclo: Ref<Ciclo | null>, recargarFicha: () => Promise<void>) {
  const sesion = usarSesion();
  const destino = usarDestinosDeDivision(ciclo);
  const puedeVer = sesion.puede('cultivos.costos.ver') && sesion.puede('cultivos.ciclos.ver');
  const {
    datos: divisiones,
    cargando,
    cargar,
  } = usarCarga(
    () => (puedeVer ? divisionesDelCiclo(cicloId) : Promise.resolve(SIN_DIVISIONES)),
    SIN_DIVISIONES,
    'No se pudieron cargar las divisiones del ciclo.',
  );
  const recargar = async () => {
    await Promise.all([recargarFicha(), cargar()]);
  };
  return {
    divisiones,
    cargando,
    dividir: usarDivision(ciclo, recargar, destino),
    deshacer: usarDeshacer(recargar),
    ...destino,
  };
}
