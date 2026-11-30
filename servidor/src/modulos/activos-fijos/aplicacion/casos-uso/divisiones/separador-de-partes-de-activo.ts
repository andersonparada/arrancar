import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ParteSeparada, PedidoDeParteSeparada, SeparadorDePartes } from '../../puertos/separador-de-partes.js';
import { proponerCodigo } from '../activos/proponer-codigo.js';
import { RECURSO_DE_DIVISIONES, type DependenciasDeDivisiones } from './dependencias-de-divisiones.js';
import { DivisorDeActivos } from './divisor-de-activos.js';

/**
 * Divide el activo para un traslado o una baja parcial: código correlativo, la división del §6.11 y su auditoría con el
 * activo de origen como estaba. No abre transacción ni publica: lo hace el caso de uso que lo llama.
 */
export class SeparadorDePartesDeActivo implements SeparadorDePartes {
  constructor(private readonly dependencias: DependenciasDeDivisiones) {}

  async separar(operador: Operador, pedido: PedidoDeParteSeparada): Promise<ParteSeparada> {
    const { consultas, auditoria } = this.dependencias;
    const { origen, cantidad, fecha, motivo, causa } = pedido;
    const anterior = await consultas.obtener(origen.id.valor);
    const codigo = await proponerCodigo(this.dependencias, operador);
    const hecha = await new DivisorDeActivos(this.dependencias).dividir(operador, {
      ...{ origen, cantidad, fecha, motivo, causa, codigo },
    });
    await auditoria.registrar({
      recurso: RECURSO_DE_DIVISIONES,
      registroId: hecha.division.id.valor,
      accion: 'ajustar',
      anterior,
      motivo,
    });
    return { nuevo: hecha.nuevo, evento: hecha.evento };
  }
}
