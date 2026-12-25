import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  DineroGuardadoNoDisponible,
  PagoConClaveReutilizada,
  PagoRepetidoYaAnulado,
} from '../../../dominio/errores-de-pagos-con-lo-guardado.js';
import type { PagoDto } from '../../dto/registro-de-pago.dto.js';
import { ejecutarYPublicar } from '../ejecutar-y-publicar.js';
import { pedidoEnCentavos, sumaDe, type PedidoEnCentavos } from '../pagos/comunes-del-registro.js';
import { GuardadorDelPago, type PagoYSusEventos } from '../pagos/guardador-del-pago.js';
import { LectorDelPago } from '../pagos/lector-del-pago.js';
import type { DependenciasDePagarConLoGuardado } from './dependencias-con-lo-guardado.js';
import { hashDelPedido, type PedidoConLoGuardado } from './peticion-con-lo-guardado.js';
import { PreparadorConLoGuardado, type PagoConLoGuardadoListo } from './preparador-con-lo-guardado.js';

const SIN_PERMISO = 'Para pagar con el dinero guardado necesita además el permiso de registrar lo que sale de él.';
/** Lo que admite «a quién se le dio» en la salida. */
const LARGO_DE_QUIEN_RECIBE = 150;

/**
 * Paga a un proveedor con el efectivo cobrado sin caja (CXC-DG-G, §30): un solo acto. Guarda el pago y, de última y en la
 * misma transacción, ordena la salida del dinero guardado; si no alcanza o no se puede, no queda nada. Con la misma clave y
 * lo mismo devuelve el pago ya hecho. Publica al final: contabilizar toma un candado que la salida toma después del suyo.
 */
export class PagarConLoGuardado {
  private readonly preparador: PreparadorConLoGuardado;
  private readonly guardador: GuardadorDelPago;
  private readonly lector: LectorDelPago;

  constructor(private readonly dependencias: DependenciasDePagarConLoGuardado) {
    this.preparador = new PreparadorConLoGuardado(dependencias);
    this.guardador = new GuardadorDelPago(dependencias);
    this.lector = new LectorDelPago(dependencias);
  }

  /**
   * @throws DineroGuardadoNoDisponible, AccesoDenegado, PagoConClaveReutilizada, PagoRepetidoYaAnulado, lo de un pago en
   * efectivo (cargos, montos, fecha y bancarización) y lo que rechace la salida.
   */
  async ejecutar(operador: Operador, pedido: PedidoConLoGuardado): Promise<PagoDto> {
    const pedidas = pedidoEnCentavos({ forma: 'efectivo', retiroId: null, ...pedido });
    if (!(await this.dependencias.dineroGuardado.estaDisponible(operador))) throw new DineroGuardadoNoDisponible();
    if (!pedido.puedeSacarDeLoGuardado) throw new AccesoDenegado(SIN_PERMISO);
    const { dto } = await ejecutarYPublicar(this.dependencias, operador, {
      trabajo: () => this.pagar(operador, pedido, pedidas),
      eventos: ({ eventos }) => eventos,
    });
    return dto;
  }

  /** El turno del proveedor va antes de buscar la clave: el segundo toque espera y encuentra el pago ya hecho. */
  private async pagar(
    operador: Operador,
    pedido: PedidoConLoGuardado,
    pedidas: PedidoEnCentavos,
  ): Promise<PagoYSusEventos> {
    await this.dependencias.bloqueoDeBancarizacion.bloquear([pedido.proveedorId]);
    const hashDelContenido = hashDelPedido(operador.usuarioId, pedido, pedidas.lineas);
    const hecho = await this.yaHecho(operador, pedido.claveDeIdempotencia, hashDelContenido);
    if (hecho) return { dto: hecho, eventos: [] };
    const listo = await this.preparador.preparar(operador, { pedido, pedidas });
    const huella = { claveDeIdempotencia: pedido.claveDeIdempotencia, hashDelContenido };
    const guardado = await this.guardar(operador, listo, huella);
    await this.sacar(operador, listo, { pagoId: guardado.dto.id, motivo: pedido.motivo ?? null });
    return guardado;
  }

  private async yaHecho(operador: Operador, clave: string, hash: string): Promise<PagoDto | null> {
    const previo = await this.dependencias.porClave.buscar(clave);
    if (!previo) return null;
    if (previo.hashDelContenido !== hash) throw new PagoConClaveReutilizada();
    if (previo.estado === 'anulado') throw new PagoRepetidoYaAnulado();
    return (await this.lector.leer(operador, (await this.dependencias.pagos.buscar(previo.id))!)).dto;
  }

  private guardar(
    operador: Operador,
    { pago, cargos, fecha, hoy, fechaDeInicio, bancarizacion }: PagoConLoGuardadoListo,
    huellaDelGuardado: { claveDeIdempotencia: string; hashDelContenido: string },
  ): Promise<PagoYSusEventos> {
    const { motivoSinBancarizar, avisos } = bancarizacion;
    return this.guardador.guardar(operador, {
      pedido: { ...pago.peticion, motivoSinBancarizar },
      pagoId: crypto.randomUUID(),
      ...{ fecha, hoy, fechaDeInicio, huellaDelGuardado },
      beneficiario: pago.lineas[0]!.fila.libro.proveedorNombre,
      movimiento: null,
      bloqueado: { lineas: pago.lineas, guardados: cargos },
      diferencias: [],
      avisosDeEfectivo: avisos,
      sinBancarizar: motivoSinBancarizar !== null,
    });
  }

  /** Sale exactamente lo que se paga. Se corta por letras completas: cortar a la mitad haría rechazar la salida. */
  private sacar(
    operador: Operador,
    { pago, fecha }: PagoConLoGuardadoListo,
    { pagoId, motivo }: { pagoId: string; motivo: string | null },
  ): Promise<void> {
    const proveedor = [...pago.lineas[0]!.fila.libro.proveedorNombre].slice(0, LARGO_DE_QUIEN_RECIBE).join('');
    return this.dependencias.dineroGuardado.sacar(operador, {
      ...{ pagoDeProveedorId: pagoId, fecha, motivo, entregadoA: proveedor },
      montoCentavos: sumaDe(pago.lineas),
    });
  }
}
