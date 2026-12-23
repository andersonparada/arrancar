import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type { SaldosDeClientes } from '../../puertos/puertos-de-documentos.js';
import type { CreditoDelClienteDto } from '../../dto/pago-en-caja.dto.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/** Lo que el mostrador ve antes de fiar: cuánto debe el cliente, su límite y sus días (§4.4). */
export class ObtenerCreditoDelCliente extends CasoDeUsoConFuncion<string, CreditoDelClienteDto> {
  readonly requisito = requiere('credito');

  constructor(
    private readonly dependencias: {
      guardia: GuardiaDeFunciones;
      condiciones: CondicionesDeClientes;
      saldos: SaldosDeClientes;
    },
  ) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, clienteId: string): Promise<CreditoDelClienteDto> {
    const { condiciones, saldos } = this.dependencias;
    const { limiteCentavos, diasDeCredito } = await condiciones.de(clienteId);
    const saldo = await saldos.saldoCentavos(clienteId);
    return {
      saldo: deCentavos(saldo),
      limite: limiteCentavos === null ? null : deCentavos(limiteCentavos),
      disponible: limiteCentavos === null ? null : deCentavos(Math.max(limiteCentavos - saldo, 0)),
      diasDeCredito,
    };
  }
}
