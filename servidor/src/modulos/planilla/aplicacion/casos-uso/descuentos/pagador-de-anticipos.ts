import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { avisosDeBancarizacion, type AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ConstanciaDeEntrega } from '../../../dominio/pagos/datos-de-pago.js';
import type { PagoDeAnticipo } from '../../../dominio/datos-de-descuento.js';
import { AnticipoInvalido } from '../../../dominio/errores-de-descuento.js';
import { PagoSinBancoConBancosActivo } from '../../../dominio/pagos/errores-de-pago.js';
import type { DatosDePagoDeAnticipo } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos, PoliticasDePagos } from '../../puertos/puertos-de-pagos.js';
import { exigirBancos } from '../pagos/dependencias-de-pagos.js';

/** El resultado de pagar: cómo y cuándo se pagó, los avisos de Bancos y si Bancos pedirá aprobación. */
export interface AnticipoPagadoPor {
  pago: PagoDeAnticipo;
  /** La de la entrega en el acto (efectivo sin banco); `null` si salió por Bancos. */
  constancia: ConstanciaDeEntrega | null;
  avisos: string[];
  advertencias: AvisoDePago[];
}

export interface OrdenDeAnticipo {
  solicitud: DatosDePagoDeAnticipo & { trabajadorId: string };
  monto: number;
  fecha: string;
  documentoId: string;
  /** El efectivo ya salió (corrección de un anticipo sin banco): no es una salida nueva. */
  dineroYaSalio?: boolean;
}

/** Saca el dinero del anticipo por donde dice la forma: Bancos (nota de débito o cheque no negociable) o efectivo sin banco. */
export class PagadorDeAnticipos {
  constructor(
    private readonly bancos: OrdenesABancos,
    private readonly consultas: Pick<ConsultasDeDescuentos, 'nombreDelTrabajador'>,
    private readonly bancarizacion: Pick<PoliticasDePagos, 'umbralDeBancarizacion'>,
  ) {}

  async pagar(operador: Operador, orden: OrdenDeAnticipo): Promise<AnticipoPagadoPor> {
    if (orden.solicitud.delDineroGuardado && orden.solicitud.forma !== 'efectivo_sin_banco') {
      throw new AnticipoInvalido('El dinero guardado solo se entrega en efectivo.');
    }
    if (orden.solicitud.forma === 'efectivo_sin_banco') return this.enEfectivo(operador, orden);
    await exigirBancos(this.bancos, operador);
    const movimiento =
      orden.solicitud.forma === 'transferencia'
        ? await this.transferir(operador, orden)
        : await this.emitirCheque(operador, orden);
    const { forma } = orden.solicitud;
    const { aprobadores } = movimiento;
    return {
      pago: {
        forma,
        fecha: orden.fecha,
        movimientoId: movimiento.movimientoId,
        pagador: null,
        pagadoPor: operador.usuarioId,
      },
      avisos: movimiento.avisos,
      constancia: null,
      advertencias: aprobadores > 0 ? [{ codigo: 'requiere_aprobacion_en_bancos', detalle: `${aprobadores}` }] : [],
    };
  }

  private async enEfectivo(operador: Operador, orden: OrdenDeAnticipo): Promise<AnticipoPagadoPor> {
    const seRevisa = !orden.dineroYaSalio && !orden.solicitud.delDineroGuardado;
    if (seRevisa && (await this.bancos.estaActivo(operador))) throw new PagoSinBancoConBancosActivo();
    const pagador = (orden.solicitud.pagador ?? '').trim();
    if (pagador.length < 3 || pagador.length > 150) throw new AnticipoInvalido('Escriba quién entrega el efectivo.');
    const { constancia } = orden.solicitud;
    if (!constancia) throw new AnticipoInvalido('Marque si la persona firmó o puso su huella al recibir el efectivo.');
    const pago = { forma: 'efectivo_sin_banco' as const, fecha: orden.fecha, movimientoId: null, pagador };
    const advertencias = await this.avisosEnEfectivo(orden);
    return { pago: { ...pago, pagadoPor: operador.usuarioId }, constancia, avisos: [], advertencias };
  }

  /** El mismo aviso por anticipo que por recibo (§37.29, 6): no bloquea. */
  private async avisosEnEfectivo({ solicitud, monto, fecha }: OrdenDeAnticipo): Promise<AvisoDePago[]> {
    const nombre = (await this.consultas.nombreDelTrabajador(solicitud.trabajadorId)) ?? '';
    const umbral = await this.bancarizacion.umbralDeBancarizacion(fecha);
    return avisosDeBancarizacion([{ nombre, montoCentavos: monto }], umbral);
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
    const decision = await this.bancos.evaluarAprobacion(operador, { ...resumen(datos), tipo: 'nota_de_debito' });
    const nota = await this.bancos.registrarNota(operador, { ...datos, tipo: 'debito', cuentaBancariaId });
    return { ...nota, aprobadores: decision.aplica ? decision.aprobadores : 0 };
  }

  private async emitirCheque(operador: Operador, orden: OrdenDeAnticipo) {
    const { chequeraId, chequeId } = orden.solicitud;
    if (!chequeraId) throw new AnticipoInvalido('Elija la chequera del cheque del anticipo.');
    const datos = await this.ordenDeBancos(operador, orden);
    const decision = await this.bancos.evaluarAprobacion(operador, { ...resumen(datos), tipo: 'cheque' });
    const cheque = await this.bancos.emitirCheque(operador, {
      ...datos,
      chequeraId,
      ...(chequeId ? { chequeId } : {}),
      noNegociable: true,
    });
    return { ...cheque, aprobadores: decision.aplica ? decision.aprobadores : 0 };
  }
}

const resumen = (datos: { beneficiario: string; montoCentavos: number; fecha: string }) => ({
  beneficiario: datos.beneficiario,
  montoCentavos: datos.montoCentavos,
  fecha: datos.fecha,
});
