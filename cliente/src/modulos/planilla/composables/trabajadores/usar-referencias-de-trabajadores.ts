import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';
import { apiGruposDePago, type GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { apiPuestos, type Puesto } from '../../servicios/puestos.api';
import { apiReferenciasDePlanilla, type LocalidadParaElegir } from '../../servicios/referencias-de-planilla.api';
import { nombresDeReferencia } from './referencias-de-trabajadores';

const SIN_PUESTOS: Puesto[] = [];
const SIN_GRUPOS: GrupoDePago[] = [];
const SIN_LOCALIDADES: LocalidadParaElegir[] = [];
const SIN_CONCEPTOS: Concepto[] = [];

interface OrigenDeLista<T> {
  permiso: string;
  traer: () => Promise<T[]>;
  vacia: T[];
  siFalla: string;
}

/** Pide una lista solo si el usuario puede verla; sin el permiso, queda vacía y el campo no se ofrece. */
function listaConPermiso<T>({ permiso, traer, vacia, siFalla }: OrigenDeLista<T>) {
  const puede = usarSesion().puede(permiso);
  const carga = usarCarga(async () => (puede ? traer() : vacia), vacia, siFalla);
  return { ...carga, puede };
}

const puestosVisibles = () =>
  listaConPermiso({
    permiso: 'planilla.puestos.ver',
    traer: () => apiPuestos.listar(),
    vacia: SIN_PUESTOS,
    siFalla: 'No se pudieron cargar los puestos.',
  });

const gruposVisibles = () =>
  listaConPermiso({
    permiso: 'planilla.grupos-de-pago.ver',
    traer: () => apiGruposDePago.listar(),
    vacia: SIN_GRUPOS,
    siFalla: 'No se pudieron cargar los grupos de pago.',
  });

const localidadesVisibles = () =>
  listaConPermiso({
    permiso: 'empresas.localidades.ver',
    traer: () => apiReferenciasDePlanilla.localidades(),
    vacia: SIN_LOCALIDADES,
    siFalla: 'No se pudieron cargar las localidades.',
  });

const conceptosVisibles = () =>
  listaConPermiso({
    permiso: 'planilla.conceptos.ver',
    traer: () => apiConceptos.listar(),
    vacia: SIN_CONCEPTOS,
    siFalla: 'No se pudieron cargar los conceptos.',
  });

/**
 * Las listas que piden los formularios de trabajadores: puestos, grupos de pago, localidades y el catálogo de
 * conceptos. Cada una se pide solo si el usuario tiene su permiso `.ver`.
 */
export function usarReferenciasDeTrabajadores() {
  const puestos = puestosVisibles();
  const grupos = gruposVisibles();
  const localidades = localidadesVisibles();
  const conceptos = conceptosVisibles();

  return {
    puestos: puestos.datos,
    grupos: grupos.datos,
    localidades: localidades.datos,
    catalogo: conceptos.datos,
    puedeElegir: { puestos: puestos.puede, grupos: grupos.puede, localidades: localidades.puede },
    cargando: computed(() => [puestos, grupos, localidades, conceptos].some((lista) => lista.cargando.value)),
    fallo: computed(() => [puestos, grupos, localidades].some((lista) => lista.fallo.value)),
    nombres: (vecindad: string | null = null) =>
      nombresDeReferencia({ localidades: localidades.datos.value, grupos: grupos.datos.value }, vecindad),
  };
}
