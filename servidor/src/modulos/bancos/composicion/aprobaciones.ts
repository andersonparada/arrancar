import { PuertaDeAprobacion } from '../aplicacion/puerta-de-aprobacion.js';
import { ConsultasDeAcumuladoDrizzle } from '../infraestructura/persistencia/consultas-de-acumulado.drizzle.js';
import { conversionDeMoneda } from './conversion-de-moneda.js';
import { PoliticaDeAprobacionesEnConfiguracion } from '../infraestructura/politica-de-aprobaciones.configuracion.js';

/** La pregunta «¿pide aprobación?» que hacen los casos de uso de cheques, notas y transferencias. */
export function puertaDeAprobacion(): PuertaDeAprobacion {
  return new PuertaDeAprobacion({
    politica: new PoliticaDeAprobacionesEnConfiguracion(),
    acumulado: new ConsultasDeAcumuladoDrizzle(),
    conversion: conversionDeMoneda(),
  });
}
