import { computed, reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiMonedas, type Moneda } from '@/modulos/core/servicios/monedas.api';
import { opcionesDeRegistros, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { OpcionDeCatalogo } from '../../servicios/catalogos.api';
import { apiContratos, type CatalogosDeContratos } from '../../servicios/contratos.api';
import { apiParcelas, type Parcela } from '../../servicios/parcelas.api';
import type { EdicionDeContrato } from './edicion-de-contrato';
import { contrapartesParaElegir } from './parcelas-del-contrato';

const SIN_CATALOGOS: CatalogosDeContratos = { localidades: [], contrapartes: [] };

/** Las monedas activas por código, para el selector de la renta. */
export const opcionesDeMonedas = (monedas: Moneda[]): OpcionDeRegistro[] =>
  monedas
    .filter(({ activa }) => activa)
    .sort((a, b) => a.codigo.localeCompare(b.codigo))
    .map(({ codigo, nombre }) => ({ valor: codigo, texto: `${codigo} · ${nombre}` }));

/**
 * Las parcelas activas de la localidad elegida. Al cambiar la localidad de un contrato nuevo se quitan las parcelas
 * marcadas: un contrato cubre parcelas de una sola localidad.
 */
function usarParcelasDeLaLocalidad(edicion: Ref<EdicionDeContrato>) {
  const avisos = usarAvisos();
  const parcelas = ref<Parcela[]>([]);
  const cargando = ref(false);

  async function cargar(localidadId: string | null, anterior?: string | null): Promise<void> {
    if (anterior && edicion.value.id === null) edicion.value.parcelas = [];
    parcelas.value = [];
    if (!localidadId) return;
    cargando.value = true;
    try {
      parcelas.value = await apiParcelas.listar({ localidadId, soloActivas: true });
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las parcelas de la localidad.');
    } finally {
      cargando.value = false;
    }
  }

  watch(() => edicion.value.localidadId, cargar, { immediate: true });
  return { parcelas, cargandoParcelas: cargando };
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

/**
 * Lo que se elige en el formulario del contrato: localidad, contraparte, moneda y parcelas de la localidad, todo por
 * nombre. `contraparteActual` es la que el contrato ya tiene, por si el tercero se inactivó.
 */
export function usarReferenciasDeContrato(
  edicion: Ref<EdicionDeContrato>,
  contraparteActual: Ref<OpcionDeCatalogo | null>,
) {
  const { datos: catalogos } = usarCarga(
    () => apiContratos.catalogos(),
    SIN_CATALOGOS,
    'No se pudieron cargar las localidades y los terceros.',
  );
  const { datos: monedas } = usarCarga(() => apiMonedas.listar(), [] as Moneda[], 'No se pudieron cargar las monedas.');
  preseleccionarLocalidadUnica(catalogos, edicion);

  const nombre = ({ nombre: texto }: { nombre: string }) => texto;
  // `reactive` abre los `computed` y los `ref`: la pantalla los lee como listas, sin `.value`.
  return reactive({
    ...usarParcelasDeLaLocalidad(edicion),
    localidades: computed(() => opcionesDeRegistros(catalogos.value.localidades, nombre, true)),
    contrapartes: computed(() =>
      opcionesDeRegistros(contrapartesParaElegir(catalogos.value.contrapartes, contraparteActual.value), nombre, true),
    ),
    monedas: computed(() => opcionesDeMonedas(monedas.value)),
  });
}

/** Lo que ofrece el formulario del contrato en sus selectores y la lista de parcelas de la localidad. */
export type ReferenciasDeContrato = ReturnType<typeof usarReferenciasDeContrato>;
