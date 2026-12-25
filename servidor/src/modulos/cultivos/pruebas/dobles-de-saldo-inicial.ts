import type { CompraAnteriorDto } from '../aplicacion/dto/saldo-inicial.dto.js';
import type { PedidoDeComprasAnteriores, ReferenciasDeSaldoInicial } from '../aplicacion/puertos/carga-inicial.js';

/** Las referencias del saldo inicial en memoria: cada prueba cambia lo que necesita. */
export class ReferenciasDeSaldoEnMemoria implements ReferenciasDeSaldoInicial {
  marcadoCentavos = 0;

  async marcadoComoYaContado(): Promise<number> {
    return this.marcadoCentavos;
  }

  rubrosActivos = true;
  enDivision = false;
  registrosPropios = false;
  cosechasEnCero = 0;
  compras: CompraAnteriorDto[] = [];

  rubroActivo = async () => this.rubrosActivos;
  nombreDeRubro = async (rubroId: string) => `Rubro ${rubroId.slice(-2)}`;
  estaEnDivisionVigente = async () => this.enDivision;
  conRegistrosPropios = async () => this.registrosPropios;
  cosechasSinCosto = async () => this.cosechasEnCero;
  comprasAnteriores = async (_pedido: PedidoDeComprasAnteriores) => this.compras;
}
