import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type { SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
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
      recibos: Pick<SaldosDeCobros, 'conSaldoDelCliente'>;
    },
  ) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, clienteId: string): Promise<CreditoDelClienteDto> {
    const { condiciones, saldos } = this.dependencias;
    const { limiteCentavos, diasDeCredito } = await condiciones.de(clienteId);
    const saldo = await saldos.saldoCentavos(clienteId);
    const libres = (await this.dependencias.recibos.conSaldoDelCliente(clienteId)).filter((r) => !r.reservadoPara);
    return {
      saldo: deCentavos(saldo),
      limite: limiteCentavos === null ? null : deCentavos(limiteCentavos),
      disponible: limiteCentavos === null ? null : deCentavos(Math.max(limiteCentavos - saldo, 0)),
      diasDeCredito,
      saldoAFavor: deCentavos(libres.reduce((suma, recibo) => suma + recibo.libreCentavos, 0)),
    };
  }
}
