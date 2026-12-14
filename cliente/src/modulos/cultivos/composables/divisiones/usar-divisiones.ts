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
import {
  copiarSinFallar,
  divisionesDelCiclo,
  mensajeDeDivision,
  type ResultadoDeLaCopia,
} from './copiar-presupuesto-proporcional';
import { datosDeDivision, divisionCerrada, divisionNueva, type EdicionDeDivision } from './edicion-de-division';

/** Lo que se le dice al operador antes de deshacer una división. */
export const RESUMEN_DE_DESHACER_DIVISION =
  'El ciclo nuevo se anula, el área vuelve al ciclo de origen y el costo trasladado regresa con la fecha de hoy. Solo se puede si el ciclo nuevo todavía no tiene labores, aplicaciones ni costos propios; si los tiene, el sistema lo dice.';

/** Lo escrito en la ventana de deshacer una división. */
export interface EdicionDeAnulacionDeDivision {
  abierta: boolean;
  motivo: string;
  division: Division | null;
}

const SIN_DIVISIONES: Division[] = [];

/** Avisa cómo salió: en rojo si la copia del presupuesto dejó renglones sin copiar, aunque la división quedó hecha. */
function avisarDivision(
  avisos: ReturnType<typeof usarAvisos>,
  mensaje: string,
  copia: ResultadoDeLaCopia | null,
): void {
  if (copia?.fallidos) avisos.error(mensaje);
  else avisos.exito(mensaje);
}

/** Dividir el ciclo que se está viendo; con la opción de copiar al nuevo la parte proporcional del presupuesto. */
function usarDivision(ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { ajustes } = usarAjustesDeSuperficie();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeDivision>(divisionCerrada());

  function abrir(): void {
    if (!ciclo.value) return;
    errores.value = {};
    edicion.value = divisionNueva(ciclo.value, ajustes.value);
  }

  async function guardar(): Promise<void> {
    if (!ciclo.value) return;
    const hecha: { division: Division | null } = { division: null };
    const datos = datosDeDivision(edicion.value);
    const cicloId = ciclo.value.id;
    if (!(await enviar(async () => (hecha.division = await apiDivisiones.dividir(cicloId, datos))))) return;
    if (!hecha.division) return;
    const copia = edicion.value.copiarPresupuesto ? await copiarSinFallar(hecha.division) : null;
    avisarDivision(avisos, mensajeDeDivision(hecha.division, copia), copia);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar, cerrar: () => (edicion.value.abierta = false) };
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

/**
 * Las divisiones del ciclo que se está viendo: la lista (es dinero, solo con `costos.ver`), dividir y deshacer. Al
 * salir bien recarga la ficha y la lista.
 */
export function usarDivisiones(cicloId: string, ciclo: Ref<Ciclo | null>, recargarFicha: () => Promise<void>) {
  const sesion = usarSesion();
  const catalogos = usarCatalogosDeCultivos();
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
    dividir: usarDivision(ciclo, recargar),
    deshacer: usarDeshacer(recargar),
    destinos: computed(() => opcionesDeDestinos(catalogos.value.destinos, null)),
  };
}
