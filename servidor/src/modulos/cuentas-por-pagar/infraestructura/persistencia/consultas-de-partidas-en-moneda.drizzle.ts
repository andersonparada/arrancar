import type {
  ConsultasDePartidasEnMoneda,
  RangoDeLaPregunta,
} from '../../aplicacion/puertos/puertos-de-partidas-en-moneda.js';
import {
  documentosEnMonedaAlFinal,
  documentosEnMonedaAnuladosEnElRango,
  saldosEnMonedaAlInicio,
} from './documentos-en-moneda.sql.js';
import { hechosDeLiquidacionEnMoneda } from './hechos-de-liquidacion.sql.js';
import { operacionesEnMoneda } from './operaciones-en-moneda.sql.js';

/** Lo que Cuentas por pagar ya guarda en moneda extranjera, para las preguntas de Multimoneda; solo lee. */
export class ConsultasDePartidasEnMonedaDrizzle implements ConsultasDePartidasEnMoneda {
  documentosAlFinal(rango: RangoDeLaPregunta) {
    return documentosEnMonedaAlFinal(rango);
  }

  anuladosEnElRango(rango: RangoDeLaPregunta) {
    return documentosEnMonedaAnuladosEnElRango(rango);
  }

  saldosAlInicio(rango: RangoDeLaPregunta) {
    return saldosEnMonedaAlInicio(rango);
  }

  hechosDeLiquidacion(rango: RangoDeLaPregunta) {
    return hechosDeLiquidacionEnMoneda(rango);
  }

  operaciones(rango: RangoDeLaPregunta) {
    return operacionesEnMoneda(rango);
  }
}
