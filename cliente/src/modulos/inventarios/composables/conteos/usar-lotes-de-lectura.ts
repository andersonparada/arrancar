import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiArticulos, type Articulo, type Lote } from '../../servicios/articulos.api';
import type { Conteo, LineaDeConteo } from '../../servicios/conteos.api';
import { articuloDeLaLinea, articuloDelCodigo, lineaDelLote, type ArticuloLeido } from './lotes-de-conteo';

/** Lo que el estado de la lectura da para poder ofrecer los lotes de un artículo. */
export interface EstadoParaLotes {
  articulo: Ref<ArticuloLeido | null>;
  lotes: Ref<Lote[] | null>;
  candidatas: Ref<LineaDeConteo[]>;
  elegirLinea: (linea: LineaDeConteo) => void;
}

const comoLeido = (a: Articulo): ArticuloLeido => ({
  id: a.id,
  codigo: a.codigo,
  nombre: a.nombre,
  unidadBaseNombre: a.unidadBaseNombre ?? '',
});

/**
 * Lo que se sabe de lo leído: el código que de verdad se leyó o escribió (no el que se pone al elegir una línea), el
 * artículo cuando se lleva por lotes y los lotes que se ofrecen (`null` hasta que se pide «otro lote»).
 */
export function usarEstadoDeLotes() {
  const leido = ref('');
  const articulo = ref<ArticuloLeido | null>(null);
  const lotes = ref<Lote[] | null>(null);
  const limpiar = (): void => {
    leido.value = '';
    articulo.value = null;
    lotes.value = null;
  };
  return { leido, articulo, lotes, limpiar };
}

/** Los artículos de la empresa, traídos una sola vez, para reconocer por su código uno que no está en la lista. */
function usarArticuloPorCodigo() {
  let articulos: Articulo[] | null = null;
  return async (codigo: string): Promise<ArticuloLeido | null> => {
    try {
      articulos ??= await apiArticulos.listar();
    } catch {
      return null;
    }
    const articulo = articuloDelCodigo(articulos, codigo);
    return articulo?.manejaLotes ? comoLeido(articulo) : null;
  };
}

/** Elige el lote: su línea del conteo, o una nueva (existencia 0) si no estaba en la lista. */
function elegirLoteDelConteo(donde: { conteo: Conteo | null; estado: EstadoParaLotes }, lote: Lote): void {
  const articulo = donde.estado.articulo.value;
  if (articulo && donde.conteo) donde.estado.elegirLinea(lineaDelLote(articulo, lote, donde.conteo.lineas));
}

/**
 * Los lotes de lo que se lee. Un artículo que lleva lotes siempre pide el lote (el código de barras es del artículo, no
 * del lote) y ofrece «otro lote» por si el que está en la mano no estaba en la lista del conteo.
 */
export function usarLotesDeLectura(conteo: Ref<Conteo | null>, estado: EstadoParaLotes) {
  const avisos = usarAvisos();
  const articuloConLotesDe = usarArticuloPorCodigo();

  async function cargarLotes(): Promise<void> {
    const articulo = estado.articulo.value;
    if (!articulo) return;
    try {
      estado.lotes.value = await apiArticulos.lotes(articulo.id);
    } catch {
      avisos.error('No se pudieron cargar los lotes. Intente de nuevo.');
    }
  }

  /** Con las líneas halladas decide si el artículo lleva lotes y, de ser así, deja listo el selector. */
  async function prepararLotes(halladas: LineaDeConteo[], codigo: string): Promise<boolean> {
    const conLote = halladas.find((linea) => linea.loteId !== null);
    const articulo = conLote ? articuloDeLaLinea(conLote) : halladas.length ? null : await articuloConLotesDe(codigo);
    if (!articulo) return false;
    estado.articulo.value = articulo;
    estado.candidatas.value = halladas;
    if (!halladas.length) await cargarLotes();
    return true;
  }

  const elegirLote = (lote: Lote): void => elegirLoteDelConteo({ conteo: conteo.value, estado }, lote);

  return { prepararLotes, cargarLotes, elegirLote };
}
