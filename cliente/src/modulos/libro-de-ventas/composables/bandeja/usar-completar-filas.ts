import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiDocumentos } from '../../servicios/documentos.api';
import { apiDteEmitidos, type DteEmitido } from '../../servicios/dte-emitidos.api';
import { consultaDeFacturas } from '../documentos/busqueda-de-facturas';
import { enGrupos, FILAS_POR_SOLICITUD, valoresDeLaFila } from './datos-de-la-bandeja';
import {
  edicionDeCompletarVacia,
  hayAlgoQueCompletar,
  notaPorCompletar,
  peticionDeCompletar,
  type EdicionDeCompletar,
} from './datos-de-completar';
import { opcionesDeFacturas } from './opciones-de-completar';

type Facturas = OpcionBuscable<string | null>[];
const formato = { fecha: formatearFecha, monto: (monto: string) => formatearMonto(monto) };

/** Las facturas vigentes del cliente de la nota (o de consumidor final); sin cliente o sin permiso, ninguna. */
async function facturasDeLaNota(nota: DteEmitido): Promise<Facturas> {
  const clienteId = valoresDeLaFila(nota).clienteId;
  if (!clienteId && nota.tipoDeIdentificacion !== 'cf') return [];
  const pagina = await apiDocumentos.listar(consultaDeFacturas(clienteId, '')).catch(() => null);
  return pagina ? opcionesDeFacturas(pagina.elementos, formato) : [];
}

/** Lo escogido en la ventana y las filas a las que se aplica. Al abrir, todo vuelve a empezar. */
function usarEstadoDeCompletar(limpiarErrores: () => void) {
  const edicion = ref(edicionDeCompletarVacia());
  const filas = ref<DteEmitido[]>([]);
  const facturas = ref<Facturas>([]);
  /** Se escogió una nota pero no hay facturas que ofrecer: la ventana dice por qué. */
  const notaSinFacturas = ref(false);

  async function abrir(marcadas: DteEmitido[]): Promise<void> {
    filas.value = marcadas;
    edicion.value = { ...edicionDeCompletarVacia(), abierta: true };
    limpiarErrores();
    const nota = notaPorCompletar(marcadas);
    facturas.value = nota ? await facturasDeLaNota(nota) : [];
    notaSinFacturas.value = nota !== null && facturas.value.length <= 1;
  }

  const cerrar = (): void => {
    edicion.value.abierta = false;
  };

  return { edicion, filas, facturas, notaSinFacturas, abrir, cerrar };
}

/** Completa de a 500 (el tope del servidor); cada grupo que se guarda se refleja en la lista aunque otro falle. */
async function completarPorGrupos(
  ids: string[],
  edicion: EdicionDeCompletar,
  alCompletar: (filas: DteEmitido[]) => void,
): Promise<void> {
  for (const grupo of enGrupos(ids, FILAS_POR_SOLICITUD)) {
    alCompletar((await apiDteEmitidos.completar(peticionDeCompletar(grupo, edicion))).elementos);
  }
}

/** La ventana «Completar»: lo escogido se aplica a todas las filas marcadas, y lo vacío no toca nada. */
export function usarCompletarFilas(alCompletar: (filas: DteEmitido[]) => void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const estado = usarEstadoDeCompletar(() => (errores.value = {}));

  async function guardar(): Promise<void> {
    if (!hayAlgoQueCompletar(estado.edicion.value)) {
      errores.value = { general: 'Escoja al menos un dato para completar.' };
      return;
    }
    const ids = estado.filas.value.map(({ id }) => id);
    const guardado = await enviar(() => completarPorGrupos(ids, estado.edicion.value, alCompletar));
    if (!guardado) return;
    avisos.exito(ids.length === 1 ? 'Se completó el DTE.' : `Se completaron ${ids.length} DTE.`);
    estado.cerrar();
  }

  return { ...estado, errores, enviando, cantidad: computed(() => estado.filas.value.length), guardar };
}
