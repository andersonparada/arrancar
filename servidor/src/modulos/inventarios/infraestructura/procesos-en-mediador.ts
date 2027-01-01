import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios-por-facturar.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ProcesosDeOtrosModulos } from '../aplicacion/reportes/puertos-de-lo-sin-factura.js';

/** Pregunta a quien ordenó cada salida si lo suyo seguía abierto; también con el módulo apagado: son datos guardados. */
export class ProcesosEnMediador implements ProcesosDeOtrosModulos {
  async enProceso(operador: Operador, documentosDeOrigen: string[], fecha: string): Promise<Set<string>> {
    if (documentosDeOrigen.length === 0) return new Set();
    const respuestas = await mediador.preguntarATodosLosInstalados(operador, 'inventarios.consumos_en_proceso', {
      documentosDeOrigen,
      fecha,
    });
    return new Set(respuestas.flatMap(({ respuesta }) => respuesta.documentosDeOrigen));
  }
}
