import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { avisoSinBodegas } from '@/modulos/core/utilidades/aviso-sin-bodegas';
import { avisoDeConceptosDeGasto, permisoParaVer, usarAvisoDeReferencias } from '../compartido/referencias-que-faltan';
import { apiArticulos, type ConceptoParaArticulo } from '../../servicios/articulos.api';
import { apiActivosParaSalidas, type ActivoParaElegir } from '../../servicios/activos-fijos.api';
import { apiBodegas, type Bodega } from '../../servicios/bodegas.api';
import { apiUbicaciones, type DepartamentoParaElegir, type LocalidadParaElegir } from '../../servicios/ubicaciones.api';
import {
  bodegaUnica,
  opcionesDeBodegasActivas,
  opcionesDeConceptos,
  opcionesDeDepartamentosActivos,
  opcionesDeLocalidadesActivas,
} from './opciones-de-documento';
import { opcionesDeActivos, opcionesDeDestino } from './destinos-de-salida';

/**
 * Las bodegas del encabezado (solo si el usuario puede verlas); con una sola, el formulario la elige solo. El aviso dice
 * el permiso que falta o, si no hay ninguna para elegir, que puede faltar la asignación.
 */
export function usarBodegasDeDocumento(alCargar: (bodegaUnicaId: string | null) => void) {
  const sesion = usarSesion();
  const verBodegas = sesion.puede(permisoParaVer('bodegas'));
  const sinPermiso = usarAvisoDeReferencias();
  const {
    datos: bodegas,
    cargando,
    fallo,
  } = usarCarga(
    async () => {
      const lista = verBodegas ? await apiBodegas.listar() : [];
      alCargar(bodegaUnica(lista));
      return lista;
    },
    [] as Bodega[],
    'No se pudieron cargar las bodegas.',
  );
  const avisoDeReferencias = computed(() => {
    if (sinPermiso.value || cargando.value || fallo.value || bodegas.value.some((b) => b.activo)) {
      return sinPermiso.value;
    }
    return avisoSinBodegas(sesion.puede('inventarios.bodegas.ver-todas'));
  });
  return { opcionesDeBodegas: computed(() => opcionesDeBodegasActivas(bodegas.value)), avisoDeReferencias };
}

/** Localidades y departamentos (centro de costo): solo se piden a quien los ve en Empresas. */
function usarCentrosDeCosto(localidadId: Ref<string | null>) {
  const sesion = usarSesion();
  const verLocalidades = sesion.puede('empresas.localidades.ver');
  const verDepartamentos = sesion.puede('empresas.departamentos.ver');
  const { datos: localidades } = usarCarga(
    async () => (verLocalidades ? apiUbicaciones.localidades() : []),
    [] as LocalidadParaElegir[],
    'No se pudieron cargar las localidades.',
  );
  const { datos: departamentos } = usarCarga(
    async () => (verDepartamentos ? apiUbicaciones.departamentos() : []),
    [] as DepartamentoParaElegir[],
    'No se pudieron cargar los departamentos.',
  );
  return {
    verLocalidades,
    verDepartamentos,
    localidades: computed(() => opcionesDeLocalidadesActivas(localidades.value)),
    departamentos: computed(() => opcionesDeDepartamentosActivos(departamentos.value, localidadId.value)),
  };
}

/**
 * Los activos fijos como destino (INV-AF): solo con Activos fijos activo y el permiso de ver sus activos. Sin eso no se
 * ofrecen los destinos de obra y mantenimiento.
 */
function usarActivosComoDestino() {
  const sesion = usarSesion();
  const verActivos = sesion.moduloActivo('activos-fijos') && sesion.puede('activos-fijos.activos.ver');
  const { datos: activos } = usarCarga(
    async () => (verActivos ? apiActivosParaSalidas.listar() : []),
    [] as ActivoParaElegir[],
    'No se pudieron cargar los activos fijos.',
  );
  return {
    verActivosFijos: verActivos,
    opcionesDeDestino: computed(() =>
      opcionesDeDestino({ conLibroDeCompras: sesion.moduloActivo('libro-de-compras'), conActivosFijos: verActivos }),
    ),
    activosPara: (destino: Parameters<typeof opcionesDeActivos>[1]) => opcionesDeActivos(activos.value, destino),
  };
}

/** Lo que la salida necesita para su destino: conceptos de gasto del libro, activos fijos y, si se ven, el centro de costo. */
export function usarDestinosDeSalida(localidadId: Ref<string | null>) {
  // Los conceptos de gasto son del Libro de compras (apagado, no hay) y los sirve el servidor con el permiso de ver artículos.
  const sesion = usarSesion();
  const verConceptos = sesion.moduloActivo('libro-de-compras') && sesion.puede(permisoParaVer('articulos'));
  const {
    datos: conceptos,
    cargando,
    fallo,
  } = usarCarga(
    async () => (verConceptos ? apiArticulos.conceptosDeGasto() : []),
    [] as ConceptoParaArticulo[],
    'No se pudieron cargar los conceptos de gasto.',
  );
  return {
    ...usarCentrosDeCosto(localidadId),
    ...usarActivosComoDestino(),
    conceptos: computed(() => opcionesDeConceptos(conceptos.value)),
    avisoDeConceptos: computed(() =>
      verConceptos
        ? avisoDeConceptosDeGasto({ cargando: cargando.value, fallo: fallo.value, cantidad: conceptos.value.length })
        : null,
    ),
  };
}
