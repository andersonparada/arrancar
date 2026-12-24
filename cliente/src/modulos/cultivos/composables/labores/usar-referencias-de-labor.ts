import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiActivosParaLabores, type ActivoParaLabor } from '../../servicios/activos-para-labores.api';
import { apiJornaleros, type Jornalero } from '../../servicios/jornaleros.api';
import { apiLabores, type CamposRecientes } from '../../servicios/labores.api';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import {
  opcionesDeCiclosParaLabor,
  opcionesDeMaquinas,
  opcionesDeParcelasDelCiclo,
  opcionesDeTiposDeLabor,
  tiposEnFichas,
} from './opciones-de-labor';

const SIN_RECIENTES: CamposRecientes = { ciclos: [], tiposDeLabor: [], bodegas: [] };
const SIN_JORNALEROS: Jornalero[] = [];
const SIN_ACTIVOS: ActivoParaLabor[] = [];

/** Pide la lista solo si el usuario puede verla; si no, queda vacía sin molestar con un error. */
function listaSiPuede<T>(puede: boolean, pedir: () => Promise<T[]>, vacia: T[]) {
  return usarCarga(() => (puede ? pedir() : Promise.resolve(vacia)), vacia, 'No se pudo cargar una lista.').datos;
}

/** Las listas que dependen de un permiso: sin él quedan vacías y la pantalla se adapta. */
function usarListasConPermiso() {
  const sesion = usarSesion();
  const puedeVerMaquinas = sesion.moduloActivo('activos-fijos') && sesion.puede('activos-fijos.activos.ver');
  return {
    puedeVerMaquinas,
    puedeDetallar: sesion.puede('cultivos.jornaleros.ver'),
    puedeRegistrarJornaleros: sesion.puede('cultivos.jornaleros.crear'),
    puedeCambiarTarifa: sesion.puede('cultivos.labores.cambiar-tarifa') && sesion.puede('cultivos.costos.ver'),
    jornaleros: listaSiPuede(sesion.puede('cultivos.jornaleros.ver'), () => apiJornaleros.listar(), SIN_JORNALEROS),
    activos: listaSiPuede(puedeVerMaquinas, () => apiActivosParaLabores.listar(), SIN_ACTIVOS),
  };
}

/**
 * Lo que se puede elegir al registrar una labor. Cada lista se pide solo si el usuario tiene el permiso de verla: los
 * ciclos abiertos vienen del catálogo, sin pedir `ciclos.ver`; sin ver jornaleros no hay detalle por trabajador; sin Activos fijos no
 * hay máquina.
 */
export function usarReferenciasDeLabor(cicloElegido: Ref<string | null>) {
  const catalogos = usarCatalogosDeCultivos();
  const puedeVerRecientes = usarSesion().puede('cultivos.labores.ver');
  const { datos: recientes } = usarCarga(
    () => (puedeVerRecientes ? apiLabores.recientes() : Promise.resolve(SIN_RECIENTES)),
    SIN_RECIENTES,
    'No se pudo cargar lo reciente.',
  );
  const { activos, puedeVerMaquinas, ...deLosPermisos } = usarListasConPermiso();
  return {
    ...deLosPermisos,
    recientes,
    puedeElegirMaquina: puedeVerMaquinas,
    fichas: computed(() => tiposEnFichas(recientes.value.tiposDeLabor, catalogos.value.tiposDeLabor)),
    tipos: computed(() => opcionesDeTiposDeLabor(catalogos.value.tiposDeLabor)),
    opcionesDeCiclos: computed(() =>
      opcionesDeCiclosParaLabor(catalogos.value.ciclosParaLabor, recientes.value.ciclos),
    ),
    opcionesDeParcelas: computed(() =>
      opcionesDeParcelasDelCiclo(catalogos.value.ciclosParaLabor.find(({ id }) => id === cicloElegido.value)),
    ),
    opcionesDeMaquinas: computed(() => opcionesDeMaquinas(activos.value)),
  };
}
