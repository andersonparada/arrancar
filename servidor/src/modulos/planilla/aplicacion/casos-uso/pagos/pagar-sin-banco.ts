import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConstanciaDeEntrega, ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { PagoSinBancoConBancosActivo } from '../../../dominio/pagos/errores-de-pago.js';
import { fechaAparte } from '../../../dominio/pagos/correccion-de-pago.js';
import { exigirFechaDePago, exigirPagador } from '../../../dominio/pagos/reglas-de-pago.js';
import { exigirConstancia } from '../../../dominio/pagos/reglas-de-retiro.js';
import type { PagoPorGuardar } from '../../puertos/puertos-de-pagos.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { armarElPago, reservarElPago } from './armado-del-pago.js';
import { exigirDiaDeEntrega } from './dia-de-entrega.js';
import { avisosAlPagar } from './avisos-al-pagar-sin-banco.js';
import {
  ejecutarUnaVezEnPagos,
  exigirMontosParaPagar,
  fechaDeEntregaEnEfectivo,
  type DependenciasDePagos,
} from './dependencias-de-pagos.js';
import { conAvisoDeAproboYPaga, dejarRastroDeAproboYPaga, exigirQuienAproboNoPaga } from './doble-control.js';
import { fichaDelPagoPorId } from './ficha-del-pago.js';
import { RegistradorDePagos } from './registrador-de-pagos.js';

/** Un recibo pagado en efectivo y cómo constató la persona que lo recibió. */
export interface ReciboEntregado {
  reciboId: string;
  constancia: string;
}

export interface SolicitudSinBanco {
  /** Con ella, reintentar el mismo pedido devuelve lo ya hecho en vez de repetirlo (§11). */
  claveDeIdempotencia?: string | undefined;
  recibos: ReciboEntregado[];
  /** Quién paga el efectivo, en texto (P-5). */
  pagador: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null;
  /** «Del dinero guardado de las ventas»: el efectivo sale de ahí, con Bancos activo o sin él. */
  delDineroGuardado?: boolean | undefined;
  /** `AAAA-MM-DD`: el día en que de verdad se entregó, si no es `fecha` (p. ej. se anota después de contar). */
  fechaDeEntrega?: string | null;
}

interface PedidoRevisado {
  solicitud: SolicitudSinBanco;
  vista: VistaDeMontos;
  pagador: string;
  constancias: ReadonlyMap<string, ConstanciaDeEntrega>;
}

/** El efectivo no pasa por la aprobación de Bancos: aprobar y pagar uno mismo se avisa, no se bloquea. */
const SIN_APROBACION = { aplica: false, aprobadores: 0 };

/** A quién se le dio, para la salida: el nombre si es una sola persona; si son varias, cuántas. */
export function aQuienSeEntrego(nombres: string[]): string {
  const personas = [...new Set(nombres)];
  return personas.length === 1 ? personas[0]!.slice(0, 150) : `${personas.length} personas de la planilla`;
}

/**
 * Paga en efectivo sin pasar por Bancos (P-5): solo si la empresa no tiene Bancos activo, o si el efectivo sale del
 * dinero guardado de las ventas (CXC-DG-C), y entonces se saca en la misma transacción. Es el control más débil, así
 * que anota quién paga (en texto) y, de cada persona, si firmó o puso huella (D22-17); queda auditado y marcado en el
 * pago. Avisa de la bancarización cuando un recibo llega al umbral de ley (C8). Como no pasa por la aprobación de
 * Bancos, quien aprobó la planilla puede pagarla: no se bloquea, se avisa (`aprobo_y_paga`) y queda el rastro.
 */
export class PagarSinBanco {
  private readonly registrador: RegistradorDePagos;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.registrador = new RegistradorDePagos(dependencias);
  }

  /**
   * @throws MontosSinPermiso, PagoSinBancoConBancosActivo, PagadorInvalido, EntregaNoPosible, FechaDePagoInvalida,
   *   PeriodoContableCerrado, RecibosDelPagoInvalidos, RecursoNoEncontrado, ReciboYaPagado, ReciboNoPagable,
   *   DineroGuardadoNoDisponible y lo que rechace quien guarda el dinero.
   */
  ejecutar(operador: Operador, datos: { solicitud: SolicitudSinBanco; vista: VistaDeMontos }): Promise<PagoDto> {
    exigirMontosParaPagar(datos.vista);
    const { solicitud, vista } = datos;
    const pagador = exigirPagador(solicitud.pagador);
    const constancias = new Map(solicitud.recibos.map((r) => [r.reciboId, exigirConstancia(r.constancia)]));
    return ejecutarUnaVezEnPagos(
      this.dependencias,
      { operador, clave: solicitud.claveDeIdempotencia, operacion: 'pagar_sin_banco' },
      () => this.pagarYSacar(operador, { solicitud, vista, pagador, constancias }),
    );
  }

  /** La salida del dinero guardado va de última: después de ella nada puede fallar por lo que se escribió. */
  private async pagarYSacar(operador: Operador, datos: PedidoRevisado): Promise<PagoDto> {
    const { solicitud, vista, pagador, constancias } = datos;
    await this.exigirDeDondeSale(operador, solicitud);
    const fecha = await fechaDeEntregaEnEfectivo(this.dependencias, operador, solicitud.fecha);
    const recibos = await this.registrador.recibosPagables(solicitud.recibos.map(({ reciboId }) => reciboId));
    if (solicitud.delDineroGuardado) await this.dependencias.dineroGuardado.tomarTurno(operador);
    const aviso = await exigirQuienAproboNoPaga(this.dependencias, { operador, recibos, decision: SIN_APROBACION });
    const entregadoEl = await this.diaDeEntrega(operador, solicitud.fechaDeEntrega, fecha);
    await this.exigirDiasNoMuyAnteriores(recibos, { fecha, entregadoEl });
    const pago = await this.pagar(operador, { pagador, recibos, fecha, constancias, entregadoEl });
    await dejarRastroDeAproboYPaga(this.dependencias, { pagoId: pago.id, aviso });
    const delDia = await avisosAlPagar(this.dependencias, { operador, solicitud, recibos, fecha, entregadoEl });
    const avisos = conAvisoDeAproboYPaga(delDia, aviso);
    const ficha = await fichaDelPagoPorId(this.dependencias, pago.id, { vista, avisos });
    if (solicitud.delDineroGuardado) await this.sacarDeLoGuardado(operador, { pago, recibos });
    return ficha;
  }

  /** Se revisan las dos fechas: la de los libros y, si es otra, el día en que se entregó. */
  private async exigirDiasNoMuyAnteriores(
    recibos: ReciboPorPagar[],
    { fecha, entregadoEl }: { fecha: string; entregadoEl: string },
  ): Promise<void> {
    const reciboIds = recibos.map(({ reciboId }) => reciboId);
    await exigirDiaDeEntrega(this.dependencias, { reciboIds, dia: fecha });
    await exigirDiaDeEntrega(this.dependencias, { reciboIds, dia: entregadoEl, campo: 'fechaDeEntrega' });
  }

  private async exigirDeDondeSale(operador: Operador, { delDineroGuardado }: SolicitudSinBanco): Promise<void> {
    const { bancos, dineroGuardado } = this.dependencias;
    if (delDineroGuardado) return dineroGuardado.exigirDisponible(operador);
    if (await bancos.estaActivo(operador)) throw new PagoSinBancoConBancosActivo();
  }

  private async sacarDeLoGuardado(
    operador: Operador,
    { pago, recibos }: { pago: PagoPorGuardar; recibos: ReciboPorPagar[] },
  ): Promise<void> {
    return this.dependencias.dineroGuardado.sacar(operador, {
      pagosAnulados: await this.pagosAnuladosDe(recibos),
      pagoDePlanillaId: pago.id,
      fecha: pago.fecha,
      montoCentavos: pago.montoCentavos,
      entregadoA: aQuienSeEntrego(recibos.map(({ nombreDelTrabajador }) => nombreDelTrabajador)),
    });
  }

  /** Los pagos anulados de las planillas de esos recibos: si no alcanza, explican dónde quedó el dinero. */
  private async pagosAnuladosDe(recibos: ReciboPorPagar[]): Promise<string[]> {
    const anulados: string[] = [];
    for (const planillaId of new Set(recibos.map((recibo) => recibo.planillaId))) {
      const pagos = await this.dependencias.consultas.listar({ planillaId, estado: 'anulado' });
      anulados.push(...pagos.map(({ id }) => id));
    }
    return anulados;
  }

  private async pagar(
    operador: Operador,
    datos: {
      pagador: string;
      recibos: ReciboPorPagar[];
      fecha: string;
      constancias: ReadonlyMap<string, ConstanciaDeEntrega>;
      entregadoEl: string;
    },
  ) {
    const { pagador, recibos, fecha, constancias, entregadoEl } = datos;
    const reservado = await reservarElPago(this.dependencias, fecha);
    const pago = await armarElPago(
      this.dependencias,
      { reservado, recibos, pago: { forma: 'efectivo_sin_banco', fecha, pagador } },
      { usuarioId: operador.usuarioId, constancias },
    );
    const conDia = { ...pago, fechaDeEntrega: fechaAparte(entregadoEl, fecha) };
    await this.registrador.guardar(operador, conDia);
    return conDia;
  }

  /** El día real de entrega: el escrito aparte, que no puede ser futuro, o el de los libros. */
  private async diaDeEntrega(operador: Operador, escrito: string | null | undefined, fecha: string): Promise<string> {
    if (!escrito) return fecha;
    exigirFechaDePago(escrito, await this.dependencias.reloj.hoy(operador));
    return escrito;
  }
}
