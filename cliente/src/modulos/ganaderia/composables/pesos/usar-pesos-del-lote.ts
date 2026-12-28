import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiPesajesDeLote, type HistorialDePesosDeLote, type PesajeDeLote } from '../../servicios/pesajes-de-lote.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import {
  datosDePesajeDeLote,
  pesajeDeLoteCerrado,
  pesajeDeLoteNuevo,
  pesajeDeLoteParaCorregir,
  type EdicionDePesajeDeLote,
} from './edicion-de-pesaje-de-lote';

type Unidad = ReturnType<typeof usarUnidadDePeso>;

/** La ventana de pesar el lote o de corregir un pesaje de lote: al guardar, recarga los pesos. */
function usarVentanaDePesajeDeLote(loteId: string, unidad: Unidad, recargar: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDePesajeDeLote>(pesajeDeLoteCerrado());

  function abrir(cabezasDelLote: number, pesaje?: PesajeDeLote): void {
    edicion.value = pesaje ? pesajeDeLoteParaCorregir(pesaje, unidad.unidad.value) : pesajeDeLoteNuevo(cabezasDelLote);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const datos = datosDePesajeDeLote(edicion.value, unidad.unidad.value);
    if (!datos) return;
    const id = edicion.value.id;
    const accion = id ? () => apiPesajesDeLote.actualizar(id, datos) : () => apiPesajesDeLote.registrar(loteId, datos);
    let aviso: string | undefined;
    if (!(await enviar(async () => (aviso = (await accion()).aviso)))) return;
    if (aviso) usarAvisos().info(aviso);
    usarAvisos().exito(id ? 'Pesaje del lote corregido.' : 'Pesaje del lote registrado.');
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Eliminar un pesaje de lote, después de decir cuál es. */
function usarEliminacionDePesajeDeLote(recargar: () => Promise<void>, unidad: Unidad) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  async function eliminar(pesaje: PesajeDeLote): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar pesaje del lote',
      mensaje:
        `¿Eliminar el pesaje del ${formatearFecha(pesaje.fecha)} (${pesaje.cabezasPesadas} cabezas, ` +
        `${unidad.mostrar(pesaje.pesoTotalKg)} en total)? Es para uno que se anotó por error.`,
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado || !(await enviar(() => apiPesajesDeLote.eliminar(pesaje.id)))) return;
    avisos.exito('Pesaje del lote eliminado.');
    await recargar();
  }

  return { eliminar };
}

/** Los pesos de un lote con su avance contra el plan de levante, y pesar el lote o corregir un pesaje. */
export function usarPesosDelLote(loteId: string) {
  const sesion = usarSesion();
  const unidad = usarUnidadDePeso();
  const {
    datos: historial,
    cargando,
    cargar,
  } = usarCarga<HistorialDePesosDeLote | null>(
    () => (sesion.puede('ganaderia.pesajes.ver') ? apiPesajesDeLote.historial(loteId) : Promise.resolve(null)),
    null,
    'No se pudieron cargar los pesos del lote.',
  );

  return {
    historial,
    cargando,
    unidad,
    ventana: usarVentanaDePesajeDeLote(loteId, unidad, cargar),
    ...usarEliminacionDePesajeDeLote(cargar, unidad),
  };
}
