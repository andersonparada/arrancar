import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ejecutarYPublicar } from '../ejecutar-y-publicar.js';
import { ProveedorSinNombreDelNit } from '../../../dominio/errores-de-registro-de-pago.js';
import { exigirFechaDeConsumo } from '../../../dominio/pago-con-tarjeta.js';
import { exigirFechaDelPago } from '../../../dominio/registro-de-pago.js';
import type { PagoDto } from '../../dto/registro-de-pago.dto.js';
import {
  exigirDiferenciasDelPago,
  fechaMinimaDeLasLineas,
  pedidoEnCentavos,
  sumaDe,
  type PedidoEnCentavos,
} from './comunes-del-registro.js';
import type { PagoPorEvaluar } from '../../puertos/puertos-de-pagos.js';
import type { DependenciasDeRegistrarPago, LineaRevisada } from './dependencias-de-pagos.js';
import { GuardadorDelPago, type PagoYSusEventos } from './guardador-del-pago.js';
import { conceptosDelPago, ordenarABancos } from './orden-a-bancos.js';
import type { PeticionDePago } from './peticion-de-pago.js';
import { RevisorDeAutorizador } from './revisor-de-autorizador.js';
import { RevisorDeLaCuentaDelPago } from './revisor-de-la-cuenta-del-pago.js';
import { RevisorDelPago } from './revisor-del-pago.js';

type PagoDeLaEvaluacion = Pick<PagoPorEvaluar, 'fecha' | 'beneficiario' | 'montoCentavos'>;

/**
 * Paga con cheque, con nota de débito o con tarjeta de crédito a un proveedor, hasta 100 cargos autorizados de una o varias contraseñas vigentes
 * suyas (§5.1). Pide la carga inicial, revisa sin bloquear, ordena a Bancos crear el cheque o la nota (así un rechazo de
 * Bancos no gasta ningún número aquí), bloquea las contraseñas y los cargos y los revisa otra vez, y guarda. La retención
 * se descuenta una sola vez, en el primer pago vigente de cada cargo. Todo o nada: si algo falla, también se deshace el
 * cheque. Es un alta (`creado_por`): no audita, salvo la diferencia de centavos, que sí.
 */
export class RegistrarPago {
  private readonly revisor: RevisorDelPago;
  private readonly guardador: GuardadorDelPago;
  private readonly autorizador: RevisorDeAutorizador;
  private readonly cuenta: RevisorDeLaCuentaDelPago;

  constructor(private readonly dependencias: DependenciasDeRegistrarPago) {
    this.revisor = new RevisorDelPago(dependencias);
    this.guardador = new GuardadorDelPago(dependencias);
    this.autorizador = new RevisorDeAutorizador(dependencias.bancos);
    this.cuenta = new RevisorDeLaCuentaDelPago(dependencias.bancos);
  }

  /**
   * @throws PagoSinDocumentos, DemasiadosDocumentosEnPago, MontoDePagoInvalido, CargoRepetido, CargoNoDisponible,
   * DocumentoFueraDeLaContrasena, DocumentoSinAutorizar, AutorizadorNoPaga, PagoMayorQueElSaldo, FechaInvalidaDelPago,
   * ProveedorSinNombreDelNit, DiferenciaFueraDelPago, DiferenciaMayorQueElSaldo, DiferenciaDePagoSobreElTope, UseLaFormaTarjeta,
   * CuentaDelPagoNoEsTarjeta, FechaDeConsumoFutura y los de Bancos.
   */
  async ejecutar(operador: Operador, pedido: PeticionDePago): Promise<PagoDto> {
    const pedidas = pedidoEnCentavos(pedido);
    const { dto } = await ejecutarYPublicar(this.dependencias, operador, {
      trabajo: () => this.registrar(operador, pedido, pedidas),
      eventos: ({ eventos }) => eventos,
    });
    return dto;
  }

  private async registrar(
    operador: Operador,
    pedido: PeticionDePago,
    pedidas: PedidoEnCentavos,
  ): Promise<PagoYSusEventos> {
    const { cargaInicial, reloj, bancos, topeDeDiferencia } = this.dependencias;
    const { lineas, diferencias } = pedidas;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const previas = await this.revisor.revisar(pedido.proveedorId, lineas);
    await exigirDiferenciasDelPago(topeDeDiferencia, operador, { lineas: previas, diferencias });
    const hoy = await reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    await this.exigirFechaYCuenta(operador, { pedido, fecha, hoy, previas, fechaDeInicio });
    const beneficiario = await this.beneficiario(pedido.proveedorId, previas);
    const montoCentavos = sumaDe(previas);
    await this.exigirOtroAutorizador(operador, { pedido, previas, evaluado: { fecha, beneficiario, montoCentavos } });
    const pagoId = crypto.randomUUID();
    const datos = { pagoId, fecha, montoCentavos, beneficiario, conceptos: conceptosDelPago(previas) };
    const movimiento = await ordenarABancos(bancos, operador, { pedido, datos });
    const bloqueado = await this.revisor.bloquearYRevisar(pedido.proveedorId, lineas, previas);
    await exigirDiferenciasDelPago(topeDeDiferencia, operador, { lineas: bloqueado.lineas, diferencias });
    return this.guardador.guardar(operador, {
      ...{ pedido, pagoId, fecha, hoy, beneficiario, movimiento, bloqueado, diferencias, fechaDeInicio },
    });
  }

  /** La fecha no precede a los documentos; con tarjeta es la del consumo (no futura) y la cuenta debe ser del tipo de la forma. */
  private async exigirFechaYCuenta(
    operador: Operador,
    por: {
      pedido: PeticionDePago;
      fecha: string;
      hoy: string;
      previas: readonly LineaRevisada[];
      fechaDeInicio: string | null;
    },
  ): Promise<void> {
    const { pedido, fecha, hoy, previas, fechaDeInicio } = por;
    exigirFechaDelPago(fecha, fechaMinimaDeLasLineas(previas, fechaDeInicio));
    if (pedido.forma === 'tarjeta') exigirFechaDeConsumo(fecha, hoy);
    await this.cuenta.exigir(operador, { pedido, fecha });
  }

  /** Quien autorizó un cargo no registra su pago si el pago pasaría por la aprobación de Bancos (§3.8). */
  private exigirOtroAutorizador(
    operador: Operador,
    por: { pedido: PeticionDePago; previas: readonly LineaRevisada[]; evaluado: PagoDeLaEvaluacion },
  ): Promise<void> {
    const { pedido, previas, evaluado } = por;
    const esNota = pedido.forma === 'nota_de_debito' || pedido.forma === 'tarjeta';
    const cuenta = esNota ? { cuentaBancariaId: pedido.cuentaBancariaId } : {};
    // El cargo de una tarjeta no pasa por la aprobación, pero la separación de funciones sigue la de la nota de débito (TC §3.8).
    const tipo = pedido.forma === 'cheque' ? 'cheque' : 'nota_de_debito';
    return this.autorizador.exigir(operador, { lineas: previas, pago: { ...evaluado, ...cuenta, tipo } });
  }

  private async beneficiario(proveedorId: string, lineas: readonly LineaRevisada[]): Promise<string> {
    const nombre = await this.dependencias.nombreDelNit.de(
      proveedorId,
      lineas.map(({ fila }) => fila.documento.id),
    );
    if (nombre === null) throw new ProveedorSinNombreDelNit();
    return nombre;
  }
}
