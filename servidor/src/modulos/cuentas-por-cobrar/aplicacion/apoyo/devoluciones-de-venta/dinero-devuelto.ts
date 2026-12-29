import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import type { DevolucionNueva } from '../../../dominio/devolucion.js';
import { DevolucionRegistrada } from '../../../dominio/eventos-de-saldo.js';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { DevolucionDeVentaNueva } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import { destinoDelPlan } from './evento.js';
import { PagoDeLaDevolucion } from '../devoluciones/pago-de-la-devolucion.js';
import { SalidaPorDevolucion, type DineroPorDevolver } from '../devoluciones-de-caja/salida-por-devolucion.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';
import type { PlanDeDevolucion } from './preparador.js';

export interface EntregaDeDinero {
  operador: Operador;
  solicitud: SolicitudDeDevolucionDeVenta;
  plan: PlanDeDevolucion;
  devolucion: DevolucionDeVentaNueva;
  /** El abono del que sale, si la devolución pasó por la cartera. */
  abonoId: string | null;
  aceptacionId: string | null;
}

const salidasDe = ({ solicitud, plan }: Pick<EntregaDeDinero, 'solicitud' | 'plan'>): DineroPorDevolver[] => [
  {
    medioId: plan.medio!.id,
    esEfectivo: plan.medio!.clase === 'efectivo',
    montoCentavos: plan.reparto.entregadoCentavos,
    referencia: plan.medio!.clase === 'efectivo' ? null : solicitud.referencia!.trim(),
  },
];

/** El dinero sale del turno abierto de la caja que vendió; si pasó por la cartera, también gasta el saldo del abono. */
export class DineroDevuelto {
  private readonly salida: SalidaPorDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolverVenta) {
    this.salida = new SalidaPorDevolucion(dependencias);
  }

  /** La aceptación del responsable del turno, si es de otra persona; se pide antes de escribir nada. */
  async exigirAceptacion(
    entrega: Pick<EntregaDeDinero, 'operador' | 'solicitud' | 'plan'> & { autorizadorId: string | null },
  ): Promise<string | null> {
    const { operador, solicitud, plan, autorizadorId } = entrega;
    if (!plan.medio || !plan.turno) return null;
    return this.salida.exigirAceptacion({
      ...{ operador, turno: plan.turno, documentoId: plan.venta.id, salidas: salidasDe(entrega) },
      autorizacionId: solicitud.autorizacionDeAceptacionId ?? null,
      autorizadorDeLaAnulacion: autorizadorId ?? operador.usuarioId,
    });
  }

  /** Al pedir la nota: que el turno ya tenga el efectivo que se va a entregar. @throws EfectivoInsuficienteParaDevolver */
  async exigirEfectivo(entrega: Pick<EntregaDeDinero, 'solicitud' | 'plan'>): Promise<void> {
    const { medio, turno } = entrega.plan;
    if (medio && turno) await this.salida.exigirEfectivo(turno, salidasDe(entrega));
  }

  /** @throws EfectivoInsuficienteParaDevolver, BancosNoDisponible */
  async entregar(entrega: EntregaDeDinero): Promise<void> {
    if (!entrega.plan.medio) return;
    const movimientoDeCajaId = entrega.plan.turno ? await this.sacarDelTurno(entrega) : undefined;
    if (entrega.abonoId) await this.gastarElSaldo(entrega, movimientoDeCajaId);
  }

  private async sacarDelTurno(entrega: EntregaDeDinero): Promise<string> {
    const { plan, devolucion, aceptacionId } = entrega;
    const salidas = salidasDe(entrega);
    await this.salida.exigirEfectivo(plan.turno!, salidas);
    const [movimientoId] = await this.salida.registrar({
      ...{ turno: plan.turno!, salidas: salidas.map((s) => ({ ...s, devolucionDeVentaId: devolucion.id })) },
      ...{ motivo: devolucion.motivo, fecha: devolucion.fecha, aceptacionId },
    });
    return movimientoId!;
  }

  private async gastarElSaldo(entrega: EntregaDeDinero, movimientoDeCajaId: string | undefined): Promise<void> {
    const { numeradorDeDevoluciones, devoluciones, publicadorDeEventos } = this.dependencias;
    const { numero, anio } = await numeradorDeDevoluciones.siguiente(entrega.devolucion.fecha);
    const id = crypto.randomUUID();
    const { movimientoId, cuentaBancariaId } = await this.pagarPorBancos(entrega, id);
    const nueva = devolucionDeSaldo(entrega, { id, numero, anioDeNumero: anio, movimientoId, movimientoDeCajaId });
    await devoluciones.agregar(nueva);
    const salio = { destinoDelDinero: destinoDelPlan(entrega.plan), cuentaBancariaId };
    await publicadorDeEventos.publicar([eventoDeSaldo(entrega.operador, nueva, salio)]);
  }

  /** El cheque o la nota de débito de Bancos; sin Bancos no hay movimiento. */
  private pagarPorBancos({ operador, solicitud, plan, devolucion }: EntregaDeDinero, id: string) {
    if (!plan.porBancos) return Promise.resolve({ movimientoId: null, cuentaBancariaId: null });
    const { chequeraId, cuentaBancariaId, noNegociable } = solicitud;
    const referencia = solicitud.referencia?.trim() || undefined;
    return new PagoDeLaDevolucion(this.dependencias).pagar(
      operador,
      { medio: plan.porBancos, bancosActivo: true, chequeraId, cuentaBancariaId, noNegociable, referencia },
      {
        ...{ devolucionId: id, fecha: devolucion.fecha, montoCentavos: plan.reparto.entregadoCentavos },
        beneficiario: plan.venta.nombreDelCliente!,
      },
    );
  }
}

interface DatosDeLaDevolucionDeSaldo {
  id: string;
  numero: number;
  anioDeNumero: number;
  movimientoId: string | null;
  movimientoDeCajaId: string | undefined;
}

function devolucionDeSaldo(
  { plan, devolucion, abonoId }: EntregaDeDinero,
  { movimientoDeCajaId, ...propios }: DatosDeLaDevolucionDeSaldo,
): DevolucionNueva {
  const { venta, reparto, medio, porBancos } = plan;
  const comoSeDio = porBancos ?? (medio!.clase === 'otro' ? 'transferencia' : medio!.clase);
  return {
    ...propios,
    ...(movimientoDeCajaId && { movimientoDeCajaId }),
    clienteId: venta.clienteId!,
    fecha: devolucion.fecha,
    montoCentavos: reparto.entregadoCentavos,
    medio: comoSeDio,
    referencia: comoSeDio === 'efectivo' ? null : devolucion.referencia,
    recibidoPor: devolucion.recibidoPor!,
    motivo: devolucion.motivo,
    nombreDelCliente: venta.nombreDelCliente,
    entregadoPor: null,
    laHizoElDueno: false,
    autorizacionId: null,
    devolucionDeVentaId: devolucion.id,
    origenes: [{ cobroId: null, abonoId, montoCentavos: reparto.entregadoCentavos }],
  };
}

const eventoDeSaldo = (
  operador: Operador,
  nueva: DevolucionNueva,
  salio: Pick<EventosDominio['cuentas-por-cobrar.devolucion_registrada'], 'destinoDelDinero' | 'cuentaBancariaId'>,
): DevolucionRegistrada =>
  new DevolucionRegistrada({
    ...salio,
    empresaId: operador.empresaId,
    devolucionId: nueva.id,
    clienteId: nueva.clienteId,
    fecha: nueva.fecha,
    montoCentavos: nueva.montoCentavos,
    medio: nueva.medio,
    referencia: nueva.referencia,
    movimientoId: nueva.movimientoId,
    origenes: nueva.origenes,
  });
