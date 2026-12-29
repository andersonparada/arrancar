import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAjustes, type Ajuste, type LineaDeAjuste } from '../../servicios/ajustes.api';
import { usarVentanaDeMotivo } from '../compartido/usar-ventana-de-motivo';
import { mensajeDeAprobacion, resumenDeSoportes, tituloDeAjuste } from './detalles-de-ajuste';
import { usarCorreccionDeSoporte } from './usar-correccion-de-soporte';
import type { AccionDeLinea } from './soporte-mientras-espera';
import { usarAnotacionDeFactura, usarSinFactura } from './usar-factura-del-faltante';
import { usarSoporteEnEspera } from './usar-soporte-en-espera';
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
      const soportes = resumenDeSoportes(ajuste.value);
      avisos.exito(`${tituloDeAjuste(ajuste.value)} aprobado: el inventario ya cambió. ${soportes}`.trim());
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
    resultado.avisos.forEach((aviso) => avisos.info(aviso));
  };
  return {
    rechazo: usarVentanaDeMotivo(
      (motivo) => apiAjustes.rechazar(ajusteId, motivo),
      (resultado) => {
        terminar(resultado, 'rechazado');
        resultado.avisos.forEach((aviso) => avisos.info(aviso));
      },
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

/** Las ventanas del soporte y la factura, y la que abre cada acción de una línea. */
function usarVentanasDelSoporte(datos: Ref<Ajuste | null>) {
  const ventanas = {
    completar: usarSoportePosterior(datos),
    correccion: usarCorreccionDeSoporte(datos),
    espera: usarSoporteEnEspera(datos),
    factura: usarAnotacionDeFactura(datos),
    sinFactura: usarSinFactura(datos),
  };
  const acciones: Record<AccionDeLinea, (linea: LineaDeAjuste) => void> = {
    completar: (linea) => ventanas.completar.abrir(linea),
    corregir: (linea) => ventanas.correccion.abrir(linea, 'corregir'),
    dejar: (linea) => ventanas.correccion.abrir(linea, 'dejar'),
    numero: (linea) => ventanas.espera.abrir(linea, 'numero'),
    conteo: (linea) => ventanas.espera.abrir(linea, 'conteo'),
  };
  return { ventanas, accionDeLinea: (accion: AccionDeLinea, linea: LineaDeAjuste) => acciones[accion](linea) };
}

/**
 * La ficha de un ajuste y lo que se hace con él: aprobar, rechazar y anular, y el soporte y la factura de sus
 * faltantes.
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
    ...usarVentanasDelSoporte(datos),
  };
}
