import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DestinoDeLaSolicitud, PropiedadesDeSolicitud } from '../../../dominio/solicitud.js';
import type { SolicitudDeEmisionDeCheque } from '../../dto/cheque.dto.js';
import type { MovimientoDto, SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import type { SolicitudDeTransferencia } from '../../dto/transferencia.dto.js';
import { ChequeraSinChequesDisponibles } from '../../errores-de-resolucion.js';
import type { ConsultasCheques } from '../../puertos/consultas-cheques.js';

/** Lo que el ejecutor usa de los casos de uso de siempre: los mismos que registran un cheque, una nota y una transferencia. */
export interface CasosQueRegistran {
  emitirCheque: { ejecutar(operador: Operador, solicitud: SolicitudDeEmisionDeCheque): Promise<MovimientoDto> };
  crearMovimiento: { ejecutar(operador: Operador, solicitud: SolicitudDeMovimiento): Promise<MovimientoDto> };
  registrarTransferencia: {
    ejecutar(operador: Operador, solicitud: SolicitudDeTransferencia): Promise<{ id: string }>;
  };
  consultasCheques: Pick<ConsultasCheques, 'siguienteDeLaChequera'>;
}

/** Registra de verdad lo que una solicitud aprobada pidió, con los casos de uso de siempre y sin volver a pedir aprobación. */
export class EjecutorDeSolicitud {
  constructor(private readonly casos: CasosQueRegistran) {}

  /**
   * Corre dentro de la transacción de quien aprueba: si algo falla (sobregiro, mes conciliado…), también se deshace la
   * aprobación. `fecha` es la de A-5.
   */
  async ejecutar(
    operador: Operador,
    solicitud: Readonly<PropiedadesDeSolicitud>,
    fecha: string,
  ): Promise<DestinoDeLaSolicitud> {
    if (solicitud.tipo === 'cheque') return this.cheque(operador, solicitud, fecha);
    if (solicitud.tipo === 'nota_de_debito') return this.nota(operador, solicitud, fecha);
    return this.transferencia(operador, solicitud, fecha);
  }

  private async cheque(operador: Operador, solicitud: Readonly<PropiedadesDeSolicitud>, fecha: string) {
    const siguiente = await this.casos.consultasCheques.siguienteDeLaChequera(solicitud.chequeraId!);
    if (!siguiente) throw new ChequeraSinChequesDisponibles();
    const { monto, beneficiario, referencia, observaciones, noNegociable, paraAbonoEnCuenta, conceptoId } = solicitud;
    const { terceroId } = solicitud;
    const emitido = await this.casos.emitirCheque.ejecutar(operador, {
      chequeId: siguiente.id,
      fecha,
      monto,
      beneficiario: beneficiario!,
      noNegociable,
      paraAbonoEnCuenta,
      referencia,
      observaciones,
      conceptoId: conceptoId!,
      terceroId,
      desdeSolicitud: true,
    });
    return { movimientoId: emitido.id, transferenciaId: null };
  }

  private async nota(operador: Operador, solicitud: Readonly<PropiedadesDeSolicitud>, fecha: string) {
    const { cuentaBancariaId, monto, beneficiario, referencia, observaciones, conceptoId, terceroId } = solicitud;
    const creada = await this.casos.crearMovimiento.ejecutar(operador, {
      cuentaBancariaId,
      tipo: 'debito',
      fecha,
      monto,
      saldoInicial: false,
      referencia,
      beneficiario,
      observaciones,
      conceptoId: conceptoId!,
      terceroId,
      desdeSolicitud: true,
    });
    return { movimientoId: creada.id, transferenciaId: null };
  }

  private async transferencia(operador: Operador, solicitud: Readonly<PropiedadesDeSolicitud>, fecha: string) {
    const { cuentaBancariaId, cuentaDestinoId, monto, referencia, observaciones, conceptoId } = solicitud;
    const creada = await this.casos.registrarTransferencia.ejecutar(operador, {
      cuentaOrigenId: cuentaBancariaId,
      cuentaDestinoId: cuentaDestinoId!,
      conceptoId,
      fecha,
      monto,
      referencia,
      observaciones,
      desdeSolicitud: true,
    });
    return { movimientoId: null, transferenciaId: creada.id };
  }
}
