import { REVISE_LOS_CAMPOS } from '../compartido/avisos-del-formulario';
import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiSaldosIniciales, type DatosDeSaldoInicial, type SaldoInicial } from '../../servicios/saldos-iniciales.api';
import { fechaDeHoy } from '../compartido/fechas';
import { usarAvisoDeReferencias } from '../compartido/referencias-que-faltan';
import { textoDeLote } from '../documentos/opciones-de-renglon';
import { usarCatalogoDeRenglones } from '../documentos/usar-catalogo-de-renglones';
import { usarBodegasDeDocumento } from '../documentos/usar-referencias-de-documento';
import {
  ayudaDeTipo,
  datosDeSaldo,
  edicionDeSaldo,
  erroresDeSaldo,
  saldoVacio,
  vencimientoPropuesto,
  type EdicionDeSaldo,
} from './edicion-de-saldo';
import { MENSAJE_DE_CORREGIR } from './textos-de-saldos';

/** El catálogo de la ventana: artículos con sus lotes y unidades, bodegas, y lo que el artículo elegido pide. */
function usarCatalogoDeLaVentana(edicion: Ref<EdicionDeSaldo>) {
  const bodegaUnica = ref<string | null>(null);
  const opcionesDeBodegas = usarBodegasDeDocumento((unica) => (bodegaUnica.value = unica));
  const catalogo = usarCatalogoDeRenglones();
  const articulo = computed(() => catalogo.articuloDe(edicion.value.articuloId));
  const lotes = computed(() => catalogo.lotesDe(edicion.value.articuloId));
  return {
    bodegaUnica,
    opcionesDeBodegas,
    catalogo,
    articulo,
    reglas: computed(() => ({
      manejaLotes: articulo.value?.manejaLotes ?? false,
      manejaVencimiento: articulo.value?.manejaVencimiento ?? false,
    })),
    opcionesDeUnidades: computed(() => catalogo.opcionesDeUnidadesDe(edicion.value.articuloId)),
    lotesExistentes: computed(() => lotes.value.map((lote) => textoDeLote(lote, fechaDeHoy())).join(' · ')),
    ayudaDelTipo: computed(() => ayudaDeTipo(articulo.value?.tipoDeInventario ?? null)),
    lotes,
  };
}

type Base = ReturnType<typeof usarCatalogoDeLaVentana>;

/** Propone el vencimiento de un lote que ya existe y lo quita si el código deja de coincidir. */
function proponerVencimiento(edicion: Ref<EdicionDeSaldo>, base: Base): () => void {
  let propuesto = '';
  watch(
    () => edicion.value.loteCodigo,
    (codigo) => {
      const estado = vencimientoPropuesto(base.lotes.value, codigo, {
        vencimiento: edicion.value.loteVencimiento,
        propuesto,
      });
      propuesto = estado.propuesto;
      edicion.value.loteVencimiento = estado.vencimiento;
    },
  );
  return () => (propuesto = '');
}

/** Abrir la ventana vacía o con un renglón, y lo que cambia al elegir otro artículo o escribir un lote. */
function usarEdicionDelSaldo(edicion: Ref<EdicionDeSaldo>, base: Base, limpiarErrores: () => void) {
  const olvidarPropuesta = proponerVencimiento(edicion, base);

  function abrirNuevo(bodegaId: string | null = base.bodegaUnica.value): void {
    limpiarErrores();
    olvidarPropuesta();
    edicion.value = { ...saldoVacio(bodegaId), abierta: true };
  }

  async function abrirCorreccion(saldo: SaldoInicial, fechaDelSaldo: string | null): Promise<void> {
    await base.catalogo.cargarDetalle(saldo.articuloId);
    limpiarErrores();
    const unidadBase = base.catalogo.articuloDe(saldo.articuloId)?.unidadBaseId ?? null;
    edicion.value = edicionDeSaldo(saldo, unidadBase, fechaDelSaldo);
  }

  /** Cambiar de artículo borra lo que dependía del anterior: unidad y lote. */
  function elegirArticulo(articuloId: string | null | undefined): void {
    const actual = edicion.value;
    olvidarPropuesta();
    edicion.value = { ...actual, articuloId: articuloId ?? null, unidadId: null, loteCodigo: '', loteVencimiento: '' };
    void base.catalogo.cargarDetalle(articuloId ?? null);
  }

  return { abrirNuevo, abrirCorreccion, elegirArticulo, cerrar: () => (edicion.value.abierta = false) };
}

interface Contexto {
  recargar: () => Promise<void>;
}

/** Registra o corrige el renglón y devuelve los avisos del servidor (el umbral de Activos fijos, AFI-9). */
async function guardarRenglon(id: string | null, datos: DatosDeSaldoInicial): Promise<string[]> {
  const guardado = await (id ? apiSaldosIniciales.corregir(id, datos) : apiSaldosIniciales.registrar(datos));
  return guardado.avisos ?? [];
}

/**
 * La ventana para agregar o corregir un renglón de saldo inicial. «Guardar y agregar otro» deja la misma bodega para
 * cargar seguido lo que hay en ella. Al corregir se confirma con lo que va a pasar.
 */
export function usarVentanaDeSaldo({ recargar }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeSaldo>(saldoVacio());
  const base = usarCatalogoDeLaVentana(edicion);
  const manejo = usarEdicionDelSaldo(edicion, base, () => (errores.value = {}));

  async function guardar(agregarOtro: boolean): Promise<void> {
    errores.value = erroresDeSaldo(edicion.value, base.reglas.value);
    if (Object.keys(errores.value).length) return void avisos.error(REVISE_LOS_CAMPOS);
    const { id, bodegaId } = edicion.value;
    const datos = datosDeSaldo(edicion.value, base.reglas.value);
    if (id && !(await avisos.confirmar({ titulo: 'Corregir saldo inicial', mensaje: MENSAJE_DE_CORREGIR }))) return;
    let delServidor: string[] = [];
    const alta = async () => {
      delServidor = await guardarRenglon(id, datos);
    };
    if (!(await enviar(alta))) return;
    avisos.exito(id ? 'Renglón corregido.' : 'Renglón agregado al saldo inicial.');
    delServidor.forEach((aviso) => avisos.info(aviso));
    await recargar();
    if (agregarOtro && !id) manejo.abrirNuevo(bodegaId);
    else manejo.cerrar();
  }

  return { edicion, ...manejo, ...base, enviando, errores, avisoDeReferencias: usarAvisoDeReferencias(), guardar };
}
