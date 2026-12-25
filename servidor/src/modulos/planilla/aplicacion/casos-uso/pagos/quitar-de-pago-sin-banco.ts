import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { EntregaDePagoDeshecha } from '../../../dominio/pagos/eventos-de-pago.js';
import type { PagoDePlanilla, ReciboDelPago } from '../../../dominio/pagos/datos-de-pago.js';
import { fechaDeOperacion, type DependenciasDePagos } from './dependencias-de-pagos.js';
import { aQuienSeEntrego } from './pagar-sin-banco.js';
import { datosDelEventoDePago, RegistradorDePagos } from './registrador-de-pagos.js';

export interface ReciboPorQuitar {
  pago: PagoDePlanilla;
  recibo: ReciboDelPago;
  /** Las personas vigentes que siguen en el pago. */
  quedan: ReciboDelPago[];
  motivo: string;
}

const sumaDe = (recibos: ReciboDelPago[]): number => recibos.reduce((suma, r) => suma + r.montoCentavos, 0);

/**
 * Saca de un pago en efectivo sin banco a quien no recibió: su recibo queda por pagar, su planilla vuelve a aprobada y
 * Contabilidad devuelve su parte a la caja. Lo demás del pago, con sus firmas, no se toca.
 */
export class QuitarDePagoSinBanco {
  private readonly registrador: RegistradorDePagos;

  constructor(private readonly dependencias: DependenciasDePagos) {
    this.registrador = new RegistradorDePagos(dependencias);
  }

  /** @throws PeriodoContableCerrado y lo que rechace quien guarda el dinero. */
  async ejecutar(operador: Operador, datos: ReciboPorQuitar): Promise<void> {
    const { pago, recibo, quedan } = datos;
    const { pagos, consultas, dineroGuardado } = this.dependencias;
    const fecha = await fechaDeOperacion(this.dependencias, operador, null);
    const planillas = await consultas.planillasDe([recibo.reciboId]);
    const restante = sumaDe(quedan);
    await pagos.quitarRecibo(pago.id, { reciboId: recibo.reciboId, montoRestanteCentavos: restante });
    await this.registrador.actualizarPlanillas(planillas, false);
    // Con las planillas ya bloqueadas y antes de publicar, como al pagar.
    await dineroGuardado.tomarTurno(operador);
    await this.publicar(operador, { pago, recibo, fecha });
    await this.devolverALoGuardado(operador, { ...datos, fecha });
  }

  private async publicar(
    operador: Operador,
    { pago, recibo, fecha }: { pago: PagoDePlanilla; recibo: ReciboDelPago; fecha: string },
  ): Promise<void> {
    const soloEl = { ...pago, fecha, montoCentavos: recibo.montoCentavos, recibos: [recibo] };
    const datos = await datosDelEventoDePago(this.dependencias, { operador, pago: soloEl });
    await this.dependencias.eventos.publicar([new EntregaDePagoDeshecha(datos)]);
  }

  /** Va de último. La salida entera vuelve al dinero guardado y sale otra vez solo lo que sí se entregó. */
  private async devolverALoGuardado(
    operador: Operador,
    { pago, quedan, motivo, fecha }: ReciboPorQuitar & { fecha: string },
  ): Promise<void> {
    const { dineroGuardado, consultas } = this.dependencias;
    const documento = { pagoDePlanillaId: pago.id };
    if (!(await dineroGuardado.salioDeAhi(operador, documento))) return;
    await dineroGuardado.pagoAnulado(operador, { ...documento, fecha, motivo });
    const nombres = await consultas.nombresDeTrabajadores(quedan.map(({ trabajadorId }) => trabajadorId));
    await dineroGuardado.sacar(operador, {
      ...documento,
      fecha,
      montoCentavos: sumaDe(quedan),
      entregadoA: aQuienSeEntrego(quedan.map(({ trabajadorId }) => nombres.get(trabajadorId) ?? '')),
    });
  }
}
