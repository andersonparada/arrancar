import type {
  ConsultasDeMonedaExtranjera,
  ConversionDelRango,
  HechosDeCuentaExtranjera,
  MovimientoConTipoDeReferencia,
  RangoDeLaPregunta,
} from '../../aplicacion/puertos/consultas-de-moneda-extranjera.js';
import { conversionesDelRango } from './conversiones-del-rango.consulta.js';
import { cuentasEnMonedaExtranjera } from './cuentas-en-moneda-extranjera.consulta.js';
import { movimientosConTipoDeReferencia } from './movimientos-con-tipo-de-referencia.consulta.js';

/** Los hechos que Bancos informa a Multimoneda, leídos de lo ya guardado (RLS limita a la empresa activa). */
export class ConsultasDeMonedaExtranjeraDrizzle implements ConsultasDeMonedaExtranjera {
  cuentas(rango: RangoDeLaPregunta): Promise<HechosDeCuentaExtranjera[]> {
    return cuentasEnMonedaExtranjera(rango);
  }

  conversiones(rango: RangoDeLaPregunta): Promise<ConversionDelRango[]> {
    return conversionesDelRango(rango);
  }

  movimientosConTipoDeReferencia(rango: RangoDeLaPregunta): Promise<MovimientoConTipoDeReferencia[]> {
    return movimientosConTipoDeReferencia(rango);
  }
}
