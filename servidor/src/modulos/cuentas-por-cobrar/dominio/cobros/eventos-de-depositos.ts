import { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type {
  DepositoDeEfectivoAnuladoEnEvento,
  DepositoDeEfectivoEnEvento,
} from '../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';
import type { DepositoDeEfectivo } from './deposito-de-efectivo.js';

function datosDelDeposito(empresaId: string, deposito: DepositoDeEfectivo): DepositoDeEfectivoEnEvento {
  const { diferenciaCentavos } = deposito;
  return {
    ...{ empresaId, depositoId: deposito.id, fecha: deposito.fecha },
    ...{ cuentaBancariaId: deposito.cuentaBancariaId, movimientoId: deposito.movimientoId },
    totalCentavos: deposito.totalDeRecibosCentavos,
    montoDepositadoCentavos: deposito.montoDepositadoCentavos,
    faltanteCentavos: Math.max(0, -diferenciaCentavos),
    sobranteCentavos: Math.max(0, diferenciaCentavos),
    destinoDelFaltante: diferenciaCentavos < 0 ? 'perdida' : null,
    montoSinReciboCentavos: deposito.montoSinReciboCentavos,
    cobroIds: [...deposito.cobroIds],
    referencia: deposito.referencia,
    reemplazaAId: deposito.reemplazaAId ?? null,
  };
}

export class DepositoDeEfectivoRegistrado extends EventoDominio<DepositoDeEfectivoEnEvento> {
  readonly nombre = 'cuentas-por-cobrar.deposito_de_efectivo_registrado';

  constructor(empresaId: string, deposito: DepositoDeEfectivo) {
    super(datosDelDeposito(empresaId, deposito));
  }
}

export class DepositoDeEfectivoAnulado extends EventoDominio<DepositoDeEfectivoAnuladoEnEvento> {
  readonly nombre = 'cuentas-por-cobrar.deposito_de_efectivo_anulado';

  constructor(
    empresaId: string,
    deposito: DepositoDeEfectivo,
    anulacion: Pick<DepositoDeEfectivoAnuladoEnEvento, 'fechaDeAnulacion' | 'anulacionEnBancos'>,
  ) {
    super({ ...datosDelDeposito(empresaId, deposito), ...anulacion });
  }
}
