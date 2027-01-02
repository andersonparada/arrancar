import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { apiRegistroDeDocumentos } from '../../servicios/registro-de-documentos.api';
import { apiPagos } from '../../servicios/pagos.api';
import { apiDteRecibidos, type DteRecibido } from '../../servicios/dte-recibidos.api';
import { esNotaDeDebito } from '../documentos/tipos-de-documento-sat';
import { opcionesDeFacturas } from '../documentos/reglas-del-formulario-de-documento';
import { enGrupos, FILAS_POR_SOLICITUD, valoresDeLaFila } from './datos-de-la-bandeja';
import {
  edicionDeCompletarVacia,
  fechaDelGuardadoDeLaTanda,
  type EdicionDeCompletar,
  hayAlgoQueCompletar,
  notaPorCompletar,
  peticionDeCompletar,
} from './datos-de-completar';
import { edicionDesdeRespuesta, pendientesDelPago } from '../pagos/edicion-de-pago';
import { usarModulosDelPago } from '../pagos/usar-opciones-de-pago';
import type { GuardadoDelPago } from '../pagos/dinero-guardado-del-pago';

type Facturas = OpcionBuscable<string | null>[];
const SIN_FACTURA = { valor: null, texto: 'Elija la factura' };

/** Las facturas vigentes del proveedor de la nota, para elegir la que corrige; sin proveedor o sin permiso, ninguna. */
async function facturasDeLaNota(nota: DteRecibido): Promise<Facturas> {
  const proveedorId = valoresDeLaFila(nota).proveedorId;
  if (!proveedorId) return [];
  const pagina = await apiRegistroDeDocumentos.documentosVigentesDelProveedor(proveedorId).catch(() => null);
  return opcionesDeFacturas(pagina?.elementos ?? [], esNotaDeDebito(nota.tipoDte));
}

/** Lo escogido en la ventana y las filas a las que se aplica. Al abrir, todo vuelve a empezar. */
function usarEstadoDeCompletar(limpiarErrores: () => void) {
  const edicion = ref(edicionDeCompletarVacia());
  const filas = ref<DteRecibido[]>([]);
  const facturas = ref<Facturas>([]);

  async function abrir(marcadas: DteRecibido[]): Promise<void> {
    filas.value = marcadas;
    // Al completar una sola fila se ve lo que ya tenía contestado del pago.
    const unica = marcadas.length === 1 ? marcadas[0] : undefined;
    const pago = edicionDesdeRespuesta(unica?.borrador.pago);
    edicion.value = { ...edicionDeCompletarVacia(), abierta: true, pago };
    limpiarErrores();
    const nota = notaPorCompletar(marcadas);
    facturas.value = nota ? [SIN_FACTURA, ...(await facturasDeLaNota(nota))] : [];
  }

  const cerrar = (): void => {
    edicion.value.abierta = false;
  };

  return { edicion, filas, facturas, abrir, cerrar };
}

/** Completa de a 500 (el tope del servidor); cada grupo que se guarda se refleja en la lista aunque otro falle. */
async function completarPorGrupos(
  ids: string[],
  edicion: EdicionDeCompletar,
  alCompletar: (filas: DteRecibido[]) => void,
): Promise<void> {
  for (const grupo of enGrupos(ids, FILAS_POR_SOLICITUD)) {
    alCompletar((await apiDteRecibidos.completar(peticionDeCompletar(grupo, edicion))).elementos);
  }
}

/** En efectivo hay que saber si la empresa tiene de dónde escoger; si no se puede saber, lo dirá la vista previa. */
async function guardadoParaLaTanda(
  { pago }: EdicionDeCompletar,
  filas: DteRecibido[],
): Promise<GuardadoDelPago | undefined> {
  if (pago.situacion !== 'pagada' || pago.forma !== 'efectivo') return undefined;
  const fecha = fechaDelGuardadoDeLaTanda(pago.fecha, filas);
  const opciones = await apiPagos.opciones('pago', '', { fecha }).catch(() => null);
  return opciones?.dineroGuardado;
}

interface Tanda {
  edicion: EdicionDeCompletar;
  filas: DteRecibido[];
}

async function problemaDeCompletar({ edicion, filas }: Tanda, conBancos: boolean): Promise<string | null> {
  const guardado = await guardadoParaLaTanda(edicion, filas);
  const faltan = edicion.pago.situacion ? pendientesDelPago(edicion.pago, { conBancos, guardado }) : [];
  if (faltan.length) return `Del pago falta ${faltan.join(', ')}.`;
  return hayAlgoQueCompletar(edicion) ? null : 'Escoja al menos un dato para completar.';
}

interface Envio {
  estado: ReturnType<typeof usarEstadoDeCompletar>;
  formulario: ReturnType<typeof usarFormulario>;
  alCompletar: (filas: DteRecibido[]) => void;
}

/** Revisa lo escogido y lo envía; sabe cuándo está ocupado para no mandarlo dos veces. */
function usarEnvioDeCompletar({ estado, formulario, alCompletar }: Envio) {
  const avisos = usarAvisos();
  const modulos = usarModulosDelPago();
  const { enviando, errores, enviar } = formulario;
  /** Revisar pregunta al servidor antes de enviar: mientras tanto un segundo toque no hace nada. */
  const revisando = ref(false);

  async function revisarYGuardar(): Promise<void> {
    const tanda = { edicion: estado.edicion.value, filas: estado.filas.value };
    const general = await problemaDeCompletar(tanda, modulos.conBancos);
    if (general) return void (errores.value = { general });
    const ids = tanda.filas.map(({ id }) => id);
    if (!(await enviar(() => completarPorGrupos(ids, tanda.edicion, alCompletar)))) return;
    avisos.exito(ids.length === 1 ? 'Se completó el DTE.' : `Se completaron ${ids.length} DTE.`);
    estado.cerrar();
  }

  async function guardar(): Promise<void> {
    if (revisando.value) return;
    revisando.value = true;
    await revisarYGuardar().finally(() => (revisando.value = false));
  }

  return { guardar, ocupado: computed(() => revisando.value || enviando.value) };
}

/** La ventana «Completar»: lo escogido se aplica a todas las filas marcadas, y lo vacío no toca nada. */
export function usarCompletarFilas(alCompletar: (filas: DteRecibido[]) => void) {
  const formulario = usarFormulario();
  const { errores } = formulario;
  const estado = usarEstadoDeCompletar(() => (errores.value = {}));
  const { guardar, ocupado } = usarEnvioDeCompletar({ estado, formulario, alCompletar });

  return { ...estado, errores, enviando: ocupado, cantidad: computed(() => estado.filas.value.length), guardar };
}
