import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { avisoSinBodegas } from '@/modulos/core/utilidades/aviso-sin-bodegas';
import { apiDatosDeInsumos, type DatosDeInsumoRegistrados } from '../../servicios/datos-de-insumos.api';
import { apiLabores, type CamposRecientes, type Labor } from '../../servicios/labores.api';
import {
  apiReferenciasDeAplicacion,
  type BodegaParaAplicar,
  type ExistenciaParaAplicar,
} from '../../servicios/referencias-de-aplicacion.api';
import { opcionesDeCiclosParaLabor, opcionesDeParcelasDelCiclo } from '../labores/opciones-de-labor';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { opcionesDeBodegas, opcionesDeLaboresQueAplican, opcionesDeTiposQueAplican } from './opciones-de-aplicacion';

const SIN_RECIENTES: CamposRecientes = { ciclos: [], tiposDeLabor: [], bodegas: [] };
const SIN_BODEGAS: BodegaParaAplicar[] = [];
const SIN_EXISTENCIAS: ExistenciaParaAplicar[] = [];
const SIN_DATOS: DatosDeInsumoRegistrados[] = [];
const SIN_LABORES: Labor[] = [];
const SIN_PERMISO_DE_BODEGAS =
  'No tiene permiso para ver las bodegas: pida a quien administra los usuarios que se lo agregue a su rol.';

/** Pide la lista solo si el usuario puede verla; si no, queda vacía sin molestar con un error. */
function listaSiPuede<T>(puede: boolean, pedir: () => Promise<T>, vacia: T) {
  return usarCarga(() => (puede ? pedir() : Promise.resolve(vacia)), vacia, 'No se pudo cargar una lista.');
}

/** Lo que hay en la bodega elegida; cambia al cambiar de bodega. */
function usarExistencias(bodega: Ref<string | null>, puede: boolean) {
  const { datos, cargando, cargar } = listaSiPuede(
    puede,
    async () => (bodega.value ? apiReferenciasDeAplicacion.existencias(bodega.value) : SIN_EXISTENCIAS),
    SIN_EXISTENCIAS,
  );
  watch(bodega, () => void cargar());
  return { existencias: datos, cargandoExistencias: cargando };
}

/** Las labores del ciclo elegido, para elegir de cuál salen los insumos. */
function usarLaboresDelCiclo(ciclo: Ref<string | null>, puede: boolean) {
  const { datos, cargar } = listaSiPuede(
    puede,
    async () => (ciclo.value ? apiLabores.listar({ cicloId: ciclo.value }) : SIN_LABORES),
    SIN_LABORES,
  );
  watch(ciclo, () => void cargar());
  return datos;
}

/** Las bodegas de las que puede sacar y, si no hay ninguna para elegir, por qué. */
function usarBodegasParaAplicar() {
  const sesion = usarSesion();
  const puede = sesion.puede('inventarios.bodegas.ver');
  const carga = listaSiPuede(puede, () => apiReferenciasDeAplicacion.bodegas(), SIN_BODEGAS);
  const avisoDeBodegas = computed(() => {
    if (!puede) return SIN_PERMISO_DE_BODEGAS;
    if (carga.cargando.value || carga.fallo.value || carga.datos.value.length) return '';
    return avisoSinBodegas(sesion.puede('inventarios.bodegas.ver-todas'));
  });
  return { bodegas: carga.datos, avisoDeBodegas };
}

/** Las listas que dependen de un permiso: sin él quedan vacías y la pantalla se adapta. */
function usarListasConPermiso() {
  const sesion = usarSesion();
  const verLabores = sesion.puede('cultivos.labores.ver');
  const recientes = listaSiPuede(verLabores, () => apiLabores.recientes(), SIN_RECIENTES).datos;
  const { bodegas, avisoDeBodegas } = usarBodegasParaAplicar();
  const fichas = listaSiPuede(
    sesion.puede('cultivos.datos-de-insumos.ver'),
    () => apiDatosDeInsumos.listar(),
    SIN_DATOS,
  ).datos;
  return {
    recientes,
    bodegas,
    avisoDeBodegas,
    verLabores,
    puedeVerExistencias: sesion.puede('inventarios.existencias.ver'),
    fichasDeInsumos: computed(() => new Map(fichas.value.map((ficha) => [ficha.articuloId, ficha]))),
  };
}

/** Las opciones de los selectores a partir de los catálogos de Cultivos. */
function usarOpcionesDeCatalogos(ciclo: Ref<string | null>, recientes: Ref<CamposRecientes>) {
  const catalogos = usarCatalogosDeCultivos();
  const ciclos = computed(() => catalogos.value.ciclosParaLabor);
  return {
    tipos: computed(() => catalogos.value.tiposDeLabor),
    opcionesDeCiclos: computed(() => opcionesDeCiclosParaLabor(ciclos.value, recientes.value.ciclos)),
    opcionesDeParcelas: computed(() => opcionesDeParcelasDelCiclo(ciclos.value.find(({ id }) => id === ciclo.value))),
    opcionesDeTipos: computed(() => opcionesDeTiposQueAplican(catalogos.value.tiposDeLabor)),
  };
}

/**
 * Lo que se puede elegir al aplicar insumos. Cada lista se pide solo si el usuario tiene el permiso de verla: sin ver
 * existencias no se pueden elegir los insumos de la bodega; sin ver las fichas de insumos no hay dosis ni carencia en
 * vivo (el servidor las calcula igual al guardar); sin ver labores no se elige de cuál sale la aplicación.
 */
export function usarReferenciasDeAplicacion(entrada: { ciclo: Ref<string | null>; bodega: Ref<string | null> }) {
  const permisos = usarListasConPermiso();
  const labores = usarLaboresDelCiclo(entrada.ciclo, permisos.verLabores);
  const deCatalogos = usarOpcionesDeCatalogos(entrada.ciclo, permisos.recientes);
  return {
    ...usarExistencias(entrada.bodega, permisos.puedeVerExistencias),
    ...deCatalogos,
    puedeVerExistencias: permisos.puedeVerExistencias,
    puedeElegirLabor: permisos.verLabores,
    recientes: permisos.recientes,
    avisoDeBodegas: permisos.avisoDeBodegas,
    fichasDeInsumos: permisos.fichasDeInsumos,
    opcionesDeBodegas: computed(() => opcionesDeBodegas(permisos.bodegas.value, permisos.recientes.value.bodegas)),
    opcionesDeLabores: computed(() => opcionesDeLaboresQueAplican(labores.value, deCatalogos.tipos.value)),
  };
}
