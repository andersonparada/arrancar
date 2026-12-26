import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDeBancarizacion } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ConstanciaDeEntrega, ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { PagoSinBancoConBancosActivo } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirPagador } from '../../../dominio/pagos/reglas-de-pago.js';
import { exigirConstancia } from '../../../dominio/pagos/reglas-de-retiro.js';
import type { PagoPorGuardar } from '../../puertos/puertos-de-pagos.js';
import type { PagoDto } from '../../dto/pago.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { armarElPago, reservarElPago } from './armado-del-pago.js';
import {
  ejecutarUnaVezEnPagos,
  exigirMontosParaPagar,
  fechaDeOperacion,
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
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const recibos = await this.registrador.recibosPagables(solicitud.recibos.map(({ reciboId }) => reciboId));
    if (solicitud.delDineroGuardado) await this.dependencias.dineroGuardado.tomarTurno(operador);
    const aviso = await exigirQuienAproboNoPaga(this.dependencias, { operador, recibos, decision: SIN_APROBACION });
    const pago = await this.pagar(operador, { pagador, recibos, fecha, constancias });
    await dejarRastroDeAproboYPaga(this.dependencias, { pagoId: pago.id, aviso });
    const avisos = conAvisoDeAproboYPaga(await this.avisos(recibos, fecha), aviso);
    const ficha = await fichaDelPagoPorId(this.dependencias, pago.id, { vista, avisos });
    if (solicitud.delDineroGuardado) await this.sacarDeLoGuardado(operador, { pago, recibos });
    return ficha;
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
    },
  ) {
    const { pagador, recibos, fecha, constancias } = datos;
    const reservado = await reservarElPago(this.dependencias, fecha);
    const pago = await armarElPago(
      this.dependencias,
      { reservado, recibos, pago: { forma: 'efectivo_sin_banco', fecha, pagador } },
      { usuarioId: operador.usuarioId, constancias },
    );
    await this.registrador.guardar(operador, pago);
    return pago;
  }

  /** La bancarización por recibo (C8): un solo recibo en efectivo que llega al umbral. */
  private async avisos(recibos: ReciboPorPagar[], fecha: string) {
    const umbral = await this.dependencias.politicas.umbralDeBancarizacion(fecha);
    return avisosDeBancarizacion(
      recibos.map((recibo) => ({ nombre: recibo.nombreDelTrabajador, montoCentavos: recibo.netoCentavos })),
      umbral,
    );
  }
}
