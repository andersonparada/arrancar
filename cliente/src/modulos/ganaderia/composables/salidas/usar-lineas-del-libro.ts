import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCompras, type Compra, type LineaDelLibro } from '../../servicios/compras.api';
import { filtrosDeLineas, rangoInicialDeLineas } from './filtros-de-lineas-del-libro';

/** La ventana de ligar facturas del Libro de compras a una compra de ganado. */
export interface EdicionDeLineas {
  abierta: boolean;
  /** Solo las del vendedor de la compra, o las de todos los proveedores. */
  soloDelVendedor: boolean;
  /** Fechas de emisión (`AAAA-MM-DD`); vacías no limitan. */
  desde: string;
  hasta: string;
  elegidas: string[];
}

/** Las líneas elegidas, con su documento, tal como las pide el servidor. */
const paraLigar = (lineas: LineaDelLibro[], elegidas: string[]) =>
  lineas.filter((linea) => elegidas.includes(linea.lineaDeDocumentoId));

/** Cómo se lee una línea del libro: la factura, su proveedor y lo que dice. */
export function textoDeLinea(linea: LineaDelLibro): string {
  const documento = [linea.serie, linea.numeroDelDocumento].filter(Boolean).join('-');
  return `${linea.proveedor} · ${documento} · línea ${linea.numeroDeLinea}${linea.descripcion ? ` · ${linea.descripcion}` : ''}`;
}

/** Busca las líneas libres del libro, del vendedor de la compra o de todos; se repite al cambiar el interruptor. */
function usarBusquedaDeLineas(compra: () => Compra | null, edicion: Ref<EdicionDeLineas>) {
  const avisos = usarAvisos();
  const disponibles = ref<LineaDelLibro[]>([]);
  const cargando = ref(false);

  async function buscar(): Promise<void> {
    cargando.value = true;
    const { soloDelVendedor, desde, hasta } = edicion.value;
    const terceroId = soloDelVendedor ? compra()?.proveedorId : undefined;
    try {
      disponibles.value = await apiCompras.lineasDelLibro(filtrosDeLineas(terceroId, { desde, hasta }));
      const libres = disponibles.value.map((linea) => linea.lineaDeDocumentoId);
      edicion.value.elegidas = edicion.value.elegidas.filter((id) => libres.includes(id));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las facturas del Libro de compras.');
    } finally {
      cargando.value = false;
    }
  }

  watch(
    () => `${edicion.value.soloDelVendedor}|${edicion.value.desde}|${edicion.value.hasta}`,
    () => (edicion.value.abierta ? buscar() : undefined),
  );
  return { disponibles, cargando, buscar };
}

/** Liga las líneas marcadas a la compra y recarga la ficha. */
function usarLigadoDeLineas(
  compra: () => Compra | null,
  contexto: { edicion: Ref<EdicionDeLineas>; disponibles: Ref<LineaDelLibro[]> },
  recargar: () => Promise<void>,
) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<void> {
    const actual = compra();
    const lineas = paraLigar(contexto.disponibles.value, contexto.edicion.value.elegidas);
    if (!actual || !lineas.length) return void (errores.value = { lineas: 'Marque al menos una línea.' });
    if (!(await enviar(() => apiCompras.ligarLineas(actual.id, lineas)))) return;
    avisos.exito(lineas.length === 1 ? 'Línea ligada a la compra.' : `${lineas.length} líneas ligadas a la compra.`);
    contexto.edicion.value.abierta = false;
    await recargar();
  }

  return { enviando, errores, guardar };
}

/** Ligar líneas del Libro de compras: busca las que están libres y liga las que se marquen. */
export function usarLineasDelLibro(compra: () => Compra | null, recargar: () => Promise<void>) {
  const edicion = ref<EdicionDeLineas>({ abierta: false, soloDelVendedor: true, desde: '', hasta: '', elegidas: [] });
  const busqueda = usarBusquedaDeLineas(compra, edicion);
  const ligado = usarLigadoDeLineas(compra, { edicion, disponibles: busqueda.disponibles }, recargar);
  const puedeFiltrarPorVendedor = computed(() => Boolean(compra()?.proveedorId));

  async function abrir(): Promise<void> {
    const rango = rangoInicialDeLineas(compra()?.fecha);
    edicion.value = { abierta: true, soloDelVendedor: puedeFiltrarPorVendedor.value, ...rango, elegidas: [] };
    ligado.errores.value = {};
    await busqueda.buscar();
  }

  return { edicion, ...busqueda, ...ligado, puedeFiltrarPorVendedor, abrir };
}
