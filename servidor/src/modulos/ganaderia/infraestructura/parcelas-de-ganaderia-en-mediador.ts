import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ParcelasDeGanaderia, PotreroEnFecha } from '../aplicacion/puertos/parcelas-de-ganaderia.js';

/** Le pregunta a Parcelas, por el mediador y dentro de la transacción de quien pregunta, cómo es el potrero. */
export class ParcelasDeGanaderiaEnMediador implements ParcelasDeGanaderia {
  async potreroEnFecha(operador: Operador, parcelaId: string, fecha: string): Promise<PotreroEnFecha> {
    const parcela = await mediador.enviar(operador, 'parcelas.obtener_parcela_en_fecha', { parcelaId, fecha });
    return {
      localidadId: parcela.localidadId,
      nombre: parcela.nombre,
      activa: parcela.activa,
      superficieUtilM2: parcela.superficieUtilM2,
      uso: parcela.uso,
    };
  }
}
