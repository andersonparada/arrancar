import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAjustes, type Ajuste } from '../../servicios/ajustes.api';
import { usarVentanaDeMotivo } from '../compartido/usar-ventana-de-motivo';
import { mensajeDeAprobacion, tituloDeAjuste } from './detalles-de-ajuste';
import { usarSoportePosterior } from './usar-soporte-posterior';
import { usarSoportesDeAjuste } from './usar-soportes-de-ajuste';

/** Aprobar: confirma diciendo qué cambia y, si el servidor la rechaza (mes cerrado, aprobar lo propio), muestra por qué. */
function usarAprobacion(ajusteId: string, ajuste: Ref<Ajuste | null>) {
  const avisos = usarAvisos();
  const aprobando = ref(false);

  async function aprobar(): Promise<void> {
    if (!ajuste.value || aprobando.value) return;
    const titulo = `Aprobar ${tituloDeAjuste(ajuste.value)}`;
    if (!(await avisos.confirmar({ titulo, mensaje: mensajeDeAprobacion(ajuste.value), textoConfirmar: 'Aprobar' })))
      return;
    aprobando.value = true;
    try {
      ajuste.value = await apiAjustes.aprobar(ajusteId);
      avisos.exito(`${tituloDeAjuste(ajuste.value)} aprobado: el inventario ya cambió.`);
      ajuste.value.avisos.forEach((aviso) => avisos.info(aviso));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo aprobar el ajuste.');
    } finally {
      aprobando.value = false;
    }
  }

  return { aprobando, aprobar };
}

/** Rechazar y anular: cada una pide su motivo, que queda en la auditoría, y deja el ajuste como lo devuelve el servidor. */
function usarCierresDelAjuste(ajusteId: string, ajuste: Ref<Ajuste | null>) {
  const avisos = usarAvisos();
  const terminar = (resultado: Ajuste, accion: string) => {
    ajuste.value = resultado;
    avisos.exito(`${tituloDeAjuste(resultado)} ${accion}.`);
  };
  return {
    rechazo: usarVentanaDeMotivo(
      (motivo) => apiAjustes.rechazar(ajusteId, motivo),
      (resultado) => terminar(resultado, 'rechazado'),
    ),
    anulacion: usarVentanaDeMotivo(
      (motivo) => apiAjustes.anular(ajusteId, motivo),
      (resultado) => {
        terminar(resultado, 'anulado');
        resultado.avisos.forEach((aviso) => avisos.info(aviso));
      },
    ),
  };
}

/**
 * La ficha de un ajuste y lo que se hace con él: aprobar, rechazar y anular, y adjuntar o abrir los soportes de sus
 * líneas.
 */
export function usarFichaDeAjuste(ajusteId: string) {
  const { datos, cargando } = usarCarga(
    () => apiAjustes.obtener(ajusteId),
    null as Ajuste | null,
    'No se pudo cargar el ajuste.',
  );
  return {
    ajuste: datos,
    cargando,
    ...usarAprobacion(ajusteId, datos),
    ...usarCierresDelAjuste(ajusteId, datos),
    soportes: usarSoportesDeAjuste(datos),
    soportePosterior: usarSoportePosterior(datos),
  };
}
