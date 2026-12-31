import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  AceptacionResuelta,
  DteVistoPorLaSat,
} from '../../core/contratos/facturacion-fel-aceptacion.contratos.js';
import '../../core/contratos/facturacion-fel-aceptacion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { AvisosDeAceptacion, BandejaDeLaSat } from '../aplicacion/puertos/avisos-de-aceptacion.js';

export class AceptacionEnMediador implements AvisosDeAceptacion, BandejaDeLaSat {
  resuelta(operador: Operador, aviso: AceptacionResuelta): Promise<void> {
    return mediador.avisar(operador, 'facturacion-fel.aceptacion_resuelta', aviso);
  }

  async vistos(operador: Operador, autorizaciones: string[]): Promise<DteVistoPorLaSat[]> {
    if (!autorizaciones.length) return [];
    const respuestas = await mediador.preguntarATodos(operador, 'facturacion-fel.dte_vistos_por_la_sat', {
      autorizaciones,
    });
    return respuestas.flatMap(({ respuesta }) => respuesta);
  }
}
