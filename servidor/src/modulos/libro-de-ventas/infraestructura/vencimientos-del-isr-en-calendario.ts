import { calendarioLaboral } from '../../core/calendario/contexto.js';
import { sumarMeses } from '../dominio/fechas-del-libro.js';
import type { VencimientosDelIsr } from '../aplicacion/puertos/puertos-del-isr.js';

/** El ISR mensual vence el décimo día hábil del mes siguiente (calendario laboral del core). */
const DIA_HABIL_DEL_VENCIMIENTO = 10;

export class VencimientosDelIsrEnCalendario implements VencimientosDelIsr {
  vencimientoDe(periodo: string): Promise<string> {
    return calendarioLaboral.diaHabilNumero(sumarMeses(periodo, 1).slice(0, 7), DIA_HABIL_DEL_VENCIMIENTO);
  }
}
