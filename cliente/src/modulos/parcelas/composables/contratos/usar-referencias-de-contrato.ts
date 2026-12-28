import { computed, reactive, watch, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiMonedas, type Moneda } from '@/modulos/core/servicios/monedas.api';
import { opcionesDeRegistros, textoSinOpciones, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { OpcionDeCatalogo } from '../../servicios/catalogos.api';
import { apiContratos, type CatalogosDeContratos } from '../../servicios/contratos.api';
import type { EdicionDeContrato } from './edicion-de-contrato';
import type { EleccionActual } from './especie-del-formulario';
import { contrapartesParaElegir, parcelasDeLaLocalidad } from './parcelas-del-contrato';

const SIN_CATALOGOS: CatalogosDeContratos = {
  localidades: [],
  contrapartes: [],
  parcelas: [],
  articulos: [],
  unidades: [],
};

/** Lo que el contrato guardado ya tiene elegido, por si se inactivó: la contraparte y lo de Inventarios. */
export interface ActualesDelContrato {
  contraparte: OpcionDeCatalogo | null;
  articulo: EleccionActual | null;
  unidad: EleccionActual | null;
}

/** Las monedas activas por código, para el selector de la renta. */
export const opcionesDeMonedas = (monedas: Moneda[]): OpcionDeRegistro[] =>
  monedas
    .filter(({ activa }) => activa)
    .sort((a, b) => a.codigo.localeCompare(b.codigo))
    .map(({ codigo, nombre }) => ({ valor: codigo, texto: `${codigo} · ${nombre}` }));

/**
 * Las parcelas activas de la localidad elegida, del catálogo de contratos (no pide ver parcelas). Al cambiar la
 * localidad de un contrato nuevo se quitan las parcelas marcadas: un contrato cubre parcelas de una sola localidad.
 */
function quitarParcelasAlCambiarLaLocalidad(edicion: Ref<EdicionDeContrato>): void {
  watch(
    () => edicion.value.localidadId,
    (_nueva, anterior) => {
      if (anterior && edicion.value.id === null) edicion.value.parcelas = [];
    },
  );
}

/** Si la empresa tiene una sola localidad, el contrato nuevo ya nace en ella. */
function preseleccionarLocalidadUnica(catalogos: Ref<CatalogosDeContratos>, edicion: Ref<EdicionDeContrato>): void {
  watch(catalogos, ({ localidades }) => {
    const [unica] = localidades;
    if (localidades.length === 1 && unica && edicion.value.id === null && !edicion.value.localidadId) {
      edicion.value.localidadId = unica.id;
    }
  });
}

/** Lo de Inventarios que se ofrece y lo que el contrato ya tiene elegido. */
const deInventarios = (catalogos: Ref<CatalogosDeContratos>, actuales: Ref<ActualesDelContrato>) => ({
  articulos: computed(() => catalogos.value.articulos),
  unidades: computed(() => catalogos.value.unidades),
  articuloActual: computed(() => actuales.value.articulo),
  unidadActual: computed(() => actuales.value.unidad),
});

const nombre = ({ nombre: texto }: { nombre: string }) => texto;

/** Con quién puede ser el contrato y, si no hay nadie, dónde registrarlo. Cuenta los registros, no las opciones. */
function deContrapartes(
  catalogos: Ref<CatalogosDeContratos>,
  actuales: Ref<ActualesDelContrato>,
  sinRespuesta: Ref<boolean>,
) {
  const registros = computed(() => contrapartesParaElegir(catalogos.value.contrapartes, actuales.value.contraparte));
  return {
    contrapartes: computed(() => opcionesDeRegistros(registros.value, nombre, true)),
    sinContrapartes: computed(() =>
      textoSinOpciones(sinRespuesta.value, registros.value.length, 'Regístrelo antes en Clientes o Proveedores'),
    ),
  };
}

/**
 * Lo que se elige en el formulario del contrato: localidad, contraparte, moneda y parcelas de la localidad, todo por
 * nombre. `actuales` es lo que el contrato ya tiene, por si se inactivó.
 */
export function usarReferenciasDeContrato(edicion: Ref<EdicionDeContrato>, actuales: Ref<ActualesDelContrato>) {
  const {
    datos: catalogos,
    cargando,
    fallo,
  } = usarCarga(() => apiContratos.catalogos(), SIN_CATALOGOS, 'No se pudieron cargar las localidades y los terceros.');
  const { datos: monedas } = usarCarga(() => apiMonedas.listar(), [] as Moneda[], 'No se pudieron cargar las monedas.');
  preseleccionarLocalidadUnica(catalogos, edicion);
  quitarParcelasAlCambiarLaLocalidad(edicion);

  // `reactive` abre los `computed` y los `ref`: la pantalla los lee como listas, sin `.value`.
  return reactive({
    cargandoParcelas: cargando,
    parcelas: computed(() => parcelasDeLaLocalidad(catalogos.value.parcelas, edicion.value.localidadId)),
    localidades: computed(() => opcionesDeRegistros(catalogos.value.localidades, nombre, true)),
    ...deContrapartes(
      catalogos,
      actuales,
      computed(() => cargando.value || fallo.value),
    ),
    monedas: computed(() => opcionesDeMonedas(monedas.value)),
    ...deInventarios(catalogos, actuales),
  });
}

/** Lo que ofrece el formulario del contrato en sus selectores y la lista de parcelas de la localidad. */
export type ReferenciasDeContrato = ReturnType<typeof usarReferenciasDeContrato>;
