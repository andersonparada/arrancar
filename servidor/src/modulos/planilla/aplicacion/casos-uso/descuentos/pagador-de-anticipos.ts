import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PagoDeAnticipo } from '../../../dominio/datos-de-descuento.js';
import { AnticipoInvalido } from '../../../dominio/errores-de-descuento.js';
import { PagoSinBancoConBancosActivo } from '../../../dominio/pagos/errores-de-pago.js';
import type { SolicitudDeAnticipo } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import { exigirBancos } from '../pagos/dependencias-de-pagos.js';

/** El resultado de pagar: cómo y cuándo se pagó, y los avisos de Bancos. */
export interface AnticipoPagadoPor {
  pago: PagoDeAnticipo;
  avisos: string[];
}

interface OrdenDeAnticipo {
  solicitud: SolicitudDeAnticipo;
  monto: number;
  fecha: string;
  documentoId: string;
}

/** Saca el dinero del anticipo por donde dice la forma: Bancos (nota de débito o cheque no negociable) o efectivo sin banco. */
export class PagadorDeAnticipos {
  constructor(
    private readonly bancos: OrdenesABancos,
    private readonly consultas: Pick<ConsultasDeDescuentos, 'nombreDelTrabajador'>,
  ) {}

  async pagar(operador: Operador, orden: OrdenDeAnticipo): Promise<AnticipoPagadoPor> {
    if (orden.solicitud.forma === 'efectivo_sin_banco') return this.enEfectivo(operador, orden);
    await exigirBancos(this.bancos, operador);
    const movimiento =
      orden.solicitud.forma === 'transferencia'
        ? await this.transferir(operador, orden)
        : await this.emitirCheque(operador, orden);
    const { forma } = orden.solicitud;
    return {
      pago: { forma, fecha: orden.fecha, movimientoId: movimiento.movimientoId, pagador: null },
      avisos: movimiento.avisos,
    };
  }

  private async enEfectivo(operador: Operador, orden: OrdenDeAnticipo): Promise<AnticipoPagadoPor> {
    if (await this.bancos.estaActivo(operador)) throw new PagoSinBancoConBancosActivo();
    const pagador = (orden.solicitud.pagador ?? '').trim();
    if (pagador.length < 3 || pagador.length > 150) throw new AnticipoInvalido('Escriba quién entrega el efectivo.');
    return { pago: { forma: 'efectivo_sin_banco', fecha: orden.fecha, movimientoId: null, pagador }, avisos: [] };
  }

  /** Lo que se manda a Bancos en cualquiera de las dos formas: a nombre de la persona, por el concepto de sistema. */
  private async ordenDeBancos(operador: Operador, orden: OrdenDeAnticipo) {
    const beneficiario = await this.consultas.nombreDelTrabajador(orden.solicitud.trabajadorId);
    if (beneficiario === null) throw new RecursoNoEncontrado('El trabajador');
    const { monto, fecha, documentoId, solicitud } = orden;
    return {
      beneficiario,
      montoCentavos: monto,
      fecha,
      documentoId,
      conceptos: [{ claveDeSistema: 'anticipo_de_salario' as const, montoCentavos: monto }],
      ...(solicitud.referencia ? { referencia: solicitud.referencia } : {}),
    };
  }

  private async transferir(operador: Operador, orden: OrdenDeAnticipo) {
    const { cuentaBancariaId } = orden.solicitud;
    if (!cuentaBancariaId) throw new AnticipoInvalido('Elija la cuenta de la empresa de donde sale el anticipo.');
    const datos = await this.ordenDeBancos(operador, orden);
    await this.bancos.evaluarAprobacion(operador, { ...resumen(datos), tipo: 'nota_de_debito' });
    return this.bancos.registrarNota(operador, { ...datos, tipo: 'debito', cuentaBancariaId });
  }

  private async emitirCheque(operador: Operador, orden: OrdenDeAnticipo) {
    const { chequeraId, chequeId } = orden.solicitud;
    if (!chequeraId) throw new AnticipoInvalido('Elija la chequera del cheque del anticipo.');
    const datos = await this.ordenDeBancos(operador, orden);
    await this.bancos.evaluarAprobacion(operador, { ...resumen(datos), tipo: 'cheque' });
    return this.bancos.emitirCheque(operador, {
      ...datos,
      chequeraId,
      ...(chequeId ? { chequeId } : {}),
      noNegociable: true,
    });
  }
}

const resumen = (datos: { beneficiario: string; montoCentavos: number; fecha: string }) => ({
  beneficiario: datos.beneficiario,
  montoCentavos: datos.montoCentavos,
  fecha: datos.fecha,
});
