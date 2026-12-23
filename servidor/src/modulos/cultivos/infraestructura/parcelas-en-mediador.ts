import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ParcelaEnFecha, ParcelasVisibles, RamasDeParcelas } from '../aplicacion/puertos/siembras.js';
import { textoACentesimas } from '../dominio/superficie.js';
import type { NodoDeRama } from '../dominio/tierra-sembrada.js';

const aCentesimas = (metros: string | null): number | null => (metros === null ? null : textoACentesimas(metros));

/** Le pregunta a Parcelas por el mediador cómo es una parcela en una fecha; corre en la transacción de quien pregunta. */
export class ParcelasEnMediador implements ParcelasVisibles, RamasDeParcelas {
  async ramaDe(operador: Operador, pedido: { parcelaIds: string[]; fecha: string }): Promise<NodoDeRama[]> {
    const nodos = await mediador.enviar(operador, 'parcelas.rama_de_parcelas', pedido);
    return nodos.map(({ superficieUtilM2, activa: _activa, ...nodo }) => ({
      ...nodo,
      utilCentesimas: aCentesimas(superficieUtilM2),
    }));
  }

  async enFecha(operador: Operador, parcelaId: string, fecha: string): Promise<ParcelaEnFecha> {
    const parcela = await mediador.enviar(operador, 'parcelas.obtener_parcela_en_fecha', { parcelaId, fecha });
    return {
      codigo: parcela.codigo,
      nombre: parcela.nombre,
      localidadId: parcela.localidadId,
      activa: parcela.activa,
      superficieUtilCentesimas: aCentesimas(parcela.superficieUtilM2),
      uso: parcela.uso,
    };
  }
}
