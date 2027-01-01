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
async function guardadoParaLaTanda({ pago }: EdicionDeCompletar): Promise<GuardadoDelPago | undefined> {
  if (pago.situacion !== 'pagada' || pago.forma !== 'efectivo') return undefined;
  const opciones = await apiPagos.opciones('pago', '', pago.fecha).catch(() => null);
  return opciones?.dineroGuardado;
}

async function problemaDeCompletar(edicion: EdicionDeCompletar, conBancos: boolean): Promise<string | null> {
  const guardado = await guardadoParaLaTanda(edicion);
  const faltan = edicion.pago.situacion ? pendientesDelPago(edicion.pago, { conBancos, guardado }) : [];
  if (faltan.length) return `Del pago falta ${faltan.join(', ')}.`;
  return hayAlgoQueCompletar(edicion) ? null : 'Escoja al menos un dato para completar.';
}

/** La ventana «Completar»: lo escogido se aplica a todas las filas marcadas, y lo vacío no toca nada. */
export function usarCompletarFilas(alCompletar: (filas: DteRecibido[]) => void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const modulos = usarModulosDelPago();
  const estado = usarEstadoDeCompletar(() => (errores.value = {}));

  async function guardar(): Promise<void> {
    const problema = await problemaDeCompletar(estado.edicion.value, modulos.conBancos);
    if (problema) {
      errores.value = { general: problema };
      return;
    }
    const ids = estado.filas.value.map(({ id }) => id);
    const guardado = await enviar(() => completarPorGrupos(ids, estado.edicion.value, alCompletar));
    if (!guardado) return;
    avisos.exito(ids.length === 1 ? 'Se completó el DTE.' : `Se completaron ${ids.length} DTE.`);
    estado.cerrar();
  }

  return {
    ...estado,
    errores,
    enviando,
    cantidad: computed(() => estado.filas.value.length),
    guardar,
  };
}
