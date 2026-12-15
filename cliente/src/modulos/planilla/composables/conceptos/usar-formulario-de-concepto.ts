import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';
import { datosDeConcepto, edicionDe, edicionNueva, type EdicionDeConcepto } from './edicion-de-concepto';
import { ordenSugerido } from './filtros-de-conceptos';

const SIN_CONCEPTOS: Concepto[] = [];

/** El catálogo de la empresa: sirve para elegir la base de un porcentaje, nombrar códigos en la fórmula y proponer el orden. */
function usarCatalogo() {
  const { datos: catalogo, cargando } = usarCarga(
    () => apiConceptos.listar(),
    SIN_CONCEPTOS,
    'No se pudieron cargar los conceptos.',
  );
  return { catalogo, cargandoCatalogo: cargando };
}

/** Trae el concepto que se edita; si no se pudo traer, `fallo` evita guardar encima de algo que no se vio. */
function usarConceptoCargado(conceptoId: string | null, edicion: Ref<EdicionDeConcepto>) {
  const concepto = ref<Concepto | null>(null);
  const { cargando, fallo } = usarCarga(
    async () => {
      if (!conceptoId) return null;
      concepto.value = await apiConceptos.obtener(conceptoId);
      edicion.value = edicionDe(concepto.value);
      return concepto.value;
    },
    null,
    'No se pudo cargar el concepto.',
  );
  return { concepto, cargando, fallo };
}

/** Un concepto nuevo propone el orden que sigue al último del recibo en cuanto llega el catálogo. */
function proponerElOrden(edicion: Ref<EdicionDeConcepto>, catalogo: Ref<Concepto[]>, esNuevo: boolean): void {
  if (!esNuevo) return;
  watch(catalogo, (conceptos) => {
    if (edicion.value.ordenEnRecibo === '') edicion.value.ordenEnRecibo = String(ordenSugerido(conceptos));
  });
}

/** Guarda lo escrito: registra o cambia según haya id, y reparte los errores del servidor por campo. */
function usarGuardadoDeConcepto(edicion: Ref<EdicionDeConcepto>, conceptoId: string | null) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns El concepto guardado, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<Concepto | null> {
    let guardado: Concepto | null = null;
    const datos = datosDeConcepto(edicion.value);
    const aceptado = await enviar(async () => {
      guardado = conceptoId ? await apiConceptos.actualizar(conceptoId, datos) : await apiConceptos.crear(datos);
    });
    if (aceptado) avisos.exito(conceptoId ? 'Concepto actualizado.' : 'Concepto registrado.');
    return guardado;
  }

  return { enviando, errores, guardar };
}

/** Registrar un concepto o editarlo en página completa; sin id es nuevo. */
export function usarFormularioDeConcepto(conceptoId: string | null) {
  const edicion = ref<EdicionDeConcepto>({ ...edicionNueva(0), ordenEnRecibo: '' });
  const { catalogo, cargandoCatalogo } = usarCatalogo();
  const { concepto, cargando, fallo } = usarConceptoCargado(conceptoId, edicion);
  proponerElOrden(edicion, catalogo, conceptoId === null);

  return {
    ...usarGuardadoDeConcepto(edicion, conceptoId),
    edicion,
    concepto,
    catalogo,
    cargando: computed(() => cargando.value || cargandoCatalogo.value),
    fallo,
  };
}
