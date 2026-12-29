import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDteRecibidos, type DteRecibido } from '../../servicios/dte-recibidos.api';
import { apiDocumentos, type FichaDeDocumento } from '../../servicios/documentos.api';
import { apiRespaldoDeRecibos, type FacturaDeReciboAnotada } from '../../servicios/respaldo-de-recibos.api';
import { FACTURA_DE_RECIBO } from '../../textos-de-respaldo';
import { problemaDeError } from './errores-del-registro';
import {
  dtesQueCalzan,
  edicionDesdeDte,
  edicionVacia,
  erroresDeLaFactura,
  solicitudDeFactura,
  type EdicionDeFactura,
} from './factura-de-recibo';
import type { PreguntaFiscal, RespuestasFiscales } from './preguntas-fiscales';
import { usarOtrosRecibos } from './usar-otros-recibos';

/** Lo que la ventana muestra: lo escrito, lo que respondió el ensayo y lo que hay que corregir. */
function crearEstado(recibo: FichaDeDocumento) {
  const estado = {
    edicion: ref(edicionVacia(recibo)),
    respuestas: ref<RespuestasFiscales>({}),
    preguntas: ref<PreguntaFiscal[]>([]),
    revision: ref<FacturaDeReciboAnotada | null>(null),
    problema: ref<string | null>(null),
    regimenConfirmado: ref(false),
  };
  // Cambiar cualquier dato deja sin efecto lo revisado: hay que volver a revisar antes de confirmar.
  watch(
    [estado.edicion, estado.respuestas],
    () => {
      estado.revision.value = null;
      estado.problema.value = null;
    },
    { deep: true },
  );
  return estado;
}

type Estado = ReturnType<typeof crearEstado>;

/** Pendientes de la SAT que calzan con la suma; sin permiso o si falla, se escriben los datos a mano. */
function usarDtesDelRecibo(recibo: FichaDeDocumento, suma: Ref<string>) {
  const pendientes = ref<DteRecibido[]>([]);
  async function buscar(): Promise<void> {
    if (!usarSesion().puede('libro-de-compras.documentos.importar')) return;
    const busqueda = recibo.nitEmisor ?? undefined;
    const pagina = await apiDteRecibidos.listar({ estado: 'pendiente', busqueda, limite: 100 }).catch(() => null);
    pendientes.value = pagina?.elementos ?? [];
  }
  const dtes = computed(() =>
    dtesQueCalzan({ ...recibo, totales: { ...recibo.totales, total: suma.value } }, pendientes.value),
  );
  return { dtes, buscar };
}

/** Manda la factura; lo que se corrige en la ventana queda a la vista y devuelve `null`. */
function crearEnvio(reciboId: string, estado: Estado) {
  const avisos = usarAvisos();
  const enviar = async (ensayo: boolean): Promise<FacturaDeReciboAnotada | null> => {
    const { edicion, respuestas, regimenConfirmado } = estado;
    const cuerpo = solicitudDeFactura(edicion.value, respuestas.value, regimenConfirmado.value);
    try {
      return await apiRespaldoDeRecibos.anotar(reciboId, cuerpo, ensayo);
    } catch (error) {
      const problema = problemaDeError(error);
      if (!problema) throw error;
      if (problema.tipo === 'datos_fiscales') estado.preguntas.value = problema.preguntas;
      const confirmar = { titulo: 'El proveedor cambió de régimen', textoConfirmar: 'Sí, continuar' };
      if (problema.tipo === 'regimen' && (await avisos.confirmar({ ...confirmar, mensaje: problema.mensaje }))) {
        regimenConfirmado.value = true;
        return enviar(ensayo);
      }
      estado.problema.value = problema.mensaje;
      return null;
    }
  };
  return enviar;
}

type Formulario = ReturnType<typeof usarFormulario>;

interface Piezas {
  estado: Estado;
  formulario: Formulario;
  mandar: ReturnType<typeof crearEnvio>;
}

/** Revisar (ensayo) y confirmar. */
function crearPasos(
  recibo: Ref<FichaDeDocumento>,
  { estado, formulario, mandar }: Piezas,
  alConfirmar: (ficha: FichaDeDocumento) => void,
) {
  const revisar = async (): Promise<void> => {
    formulario.errores.value = erroresDeLaFactura(estado.edicion.value);
    if (Object.keys(formulario.errores.value).length > 0) return;
    await formulario.enviar(async () => (estado.revision.value = await mandar(true)));
  };
  const confirmar = async (): Promise<void> => {
    let anotada: FacturaDeReciboAnotada | null = null;
    await formulario.enviar(async () => (anotada = await mandar(false)));
    if (!anotada) return;
    usarAvisos().exito(FACTURA_DE_RECIBO.hecho);
    alConfirmar(await apiDocumentos.obtener(recibo.value.id));
  };
  return { revisar, confirmar };
}

/** Lo que se busca al abrir: los demás recibos del proveedor y los pendientes de la SAT que calzan con la suma. */
function usarBusquedasDeLaFactura(recibo: FichaDeDocumento, edicion: Ref<EdicionDeFactura>) {
  const { otros, suma, buscar: buscarOtros } = usarOtrosRecibos(recibo, edicion);
  const { dtes, buscar: buscarDtes } = usarDtesDelRecibo(recibo, suma);
  const buscar = (): void => {
    void buscarDtes();
    void buscarOtros();
  };
  return { otros, suma, dtes, buscar };
}

/**
 * «Ya me dieron la factura»: se escoge o escribe la factura, se revisa (ensayo) y se confirma. `alAnotar` recibe la
 * ficha del recibo ya con su factura.
 */
export function usarFacturaDeRecibo(recibo: Ref<FichaDeDocumento>, alAnotar: (ficha: FichaDeDocumento) => void) {
  const abierta = ref(false);
  const estado = crearEstado(recibo.value);
  const { buscar, ...busquedas } = usarBusquedasDeLaFactura(recibo.value, estado.edicion);
  const formulario = usarFormulario();
  const piezas = { estado, formulario, mandar: crearEnvio(recibo.value.id, estado) };
  const pasos = crearPasos(recibo, piezas, (ficha) => {
    abierta.value = false;
    alAnotar(ficha);
  });

  function abrir(): void {
    estado.edicion.value = edicionVacia(recibo.value);
    formulario.errores.value = {};
    abierta.value = true;
    buscar();
  }

  const escoger = (dte: DteRecibido) => (estado.edicion.value = edicionDesdeDte(estado.edicion.value, dte));
  const { enviando, errores } = formulario;
  return { abierta, ...estado, ...busquedas, enviando, errores, abrir, escoger, ...pasos };
}
