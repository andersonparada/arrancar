import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ParcelaEnFecha, ParcelasVisibles } from '../aplicacion/puertos/siembras.js';
import { textoACentesimas } from '../dominio/superficie.js';

/** Le pregunta a Parcelas por el mediador cómo es una parcela en una fecha; corre en la transacción de quien pregunta. */
export class ParcelasEnMediador implements ParcelasVisibles {
  async enFecha(operador: Operador, parcelaId: string, fecha: string): Promise<ParcelaEnFecha> {
    const parcela = await mediador.enviar(operador, 'parcelas.obtener_parcela_en_fecha', { parcelaId, fecha });
    return {
      codigo: parcela.codigo,
      nombre: parcela.nombre,
      localidadId: parcela.localidadId,
      activa: parcela.activa,
      superficieUtilCentesimas: parcela.superficieUtilM2 === null ? null : textoACentesimas(parcela.superficieUtilM2),
      uso: parcela.uso,
    };
  }
}
