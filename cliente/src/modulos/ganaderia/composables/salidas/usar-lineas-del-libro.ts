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
  /** Parte del nombre del proveedor; se usa cuando no se limita al vendedor. */
  texto: string;
  /** Fechas de emisión (`AAAA-MM-DD`); vacías no limitan. */
  desde: string;
  hasta: string;
  elegidas: string[];
}

/** Las líneas elegidas, con su documento y nada más: el servidor rechaza cualquier otro dato de la línea. */
export const paraLigar = (lineas: LineaDelLibro[], elegidas: string[]) =>
  lineas
    .filter((linea) => elegidas.includes(linea.lineaDeDocumentoId))
    .map(({ lineaDeDocumentoId, documentoDeCompraId }) => ({ lineaDeDocumentoId, documentoDeCompraId }));

/** Cómo se lee una línea del libro: la factura, su proveedor y lo que dice. */
export function textoDeLinea(linea: LineaDelLibro): string {
  const documento = [linea.serie, linea.numeroDelDocumento].filter(Boolean).join('-');
  return `${linea.proveedor} · ${documento} · línea ${linea.numeroDeLinea}${linea.descripcion ? ` · ${linea.descripcion}` : ''}`;
}

/**
 * Lo que se dice de las compras sin factura ligada: «compruebe», nunca «no está en la contabilidad», porque pudo
 * asentarse como gasto. El gasto solo se nombra si hay dinero guardado donde anotarlo.
 */
export function ayudaDeComprasSinFactura(conDineroGuardado: boolean): string {
  const gasto = conDineroGuardado ? ', o como «Un gasto» del dinero guardado, si no la hay' : '';
  return `Registrar la compra aquí suma los animales, pero no la lleva a la contabilidad. Compruebe que esté una sola vez: en el Libro de compras, si hay factura (y líguela)${gasto}. Si ya está anotada, no la registre otra vez.`;
}

const ESPERA_DE_LA_BUSQUEDA_MS = 300;

/**
 * Se vuelve a buscar al cambiar el interruptor o las fechas; el nombre del proveedor, cuando se deja de escribir y no
 * en cada tecla.
 */
function vigilarFiltros(edicion: Ref<EdicionDeLineas>, buscar: () => Promise<void>): void {
  let espera: ReturnType<typeof setTimeout> | undefined;
  const buscarSiEstaAbierta = () => (edicion.value.abierta ? buscar() : undefined);
  watch(() => `${edicion.value.soloDelVendedor}|${edicion.value.desde}|${edicion.value.hasta}`, buscarSiEstaAbierta);
  watch(
    () => edicion.value.texto,
    () => {
      clearTimeout(espera);
      espera = setTimeout(buscarSiEstaAbierta, ESPERA_DE_LA_BUSQUEDA_MS);
    },
  );
}

/** Busca las líneas libres del libro, del vendedor de la compra o de todos; se repite al cambiar el interruptor. */
function usarBusquedaDeLineas(compra: () => Compra | null, edicion: Ref<EdicionDeLineas>) {
  const avisos = usarAvisos();
  const disponibles = ref<LineaDelLibro[]>([]);
  const cargando = ref(false);
  let ultima = 0;

  async function buscar(): Promise<void> {
    const turno = ++ultima;
    cargando.value = true;
    const { soloDelVendedor, texto, desde, hasta } = edicion.value;
    const terceroId = soloDelVendedor ? compra()?.proveedorId : undefined;
    try {
      const lineas = await apiCompras.lineasDelLibro(filtrosDeLineas(terceroId, { texto, desde, hasta }));
      // Al escribir salen varias búsquedas: solo cuenta la última que se pidió.
      if (turno !== ultima) return;
      disponibles.value = lineas;
      const libres = disponibles.value.map((linea) => linea.lineaDeDocumentoId);
      edicion.value.elegidas = edicion.value.elegidas.filter((id) => libres.includes(id));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar las facturas del Libro de compras.');
    } finally {
      if (turno === ultima) cargando.value = false;
    }
  }

  vigilarFiltros(edicion, buscar);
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

/** La ventana como se abre: solo lo del vendedor si la compra lo tiene, y las fechas alrededor de la compra. */
function ventanaInicial(compra: Compra | null): EdicionDeLineas {
  const rango = rangoInicialDeLineas(compra?.fecha);
  return { abierta: true, soloDelVendedor: Boolean(compra?.proveedorId), texto: '', ...rango, elegidas: [] };
}

/** Ligar líneas del Libro de compras: busca las que están libres y liga las que se marquen. */
export function usarLineasDelLibro(compra: () => Compra | null, recargar: () => Promise<void>) {
  const edicion = ref<EdicionDeLineas>({
    abierta: false,
    soloDelVendedor: true,
    texto: '',
    desde: '',
    hasta: '',
    elegidas: [],
  });
  const busqueda = usarBusquedaDeLineas(compra, edicion);
  const ligado = usarLigadoDeLineas(compra, { edicion, disponibles: busqueda.disponibles }, recargar);
  const puedeFiltrarPorVendedor = computed(() => Boolean(compra()?.proveedorId));

  async function abrir(): Promise<void> {
    edicion.value = ventanaInicial(compra());
    ligado.errores.value = {};
    await busqueda.buscar();
  }

  return { edicion, ...busqueda, ...ligado, puedeFiltrarPorVendedor, abrir };
}
