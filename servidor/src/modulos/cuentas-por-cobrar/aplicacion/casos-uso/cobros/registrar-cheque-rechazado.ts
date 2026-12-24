import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import {
  debitoDelRechazo,
  exigirSalidaDeLaCaja,
  fechaDelRechazo,
  recibosDelCheque,
} from '../../../dominio/cobros/cheque-rechazado.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import { debitarElCheque } from '../../apoyo/cobros/debito-del-cheque.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import type { DependenciasDeRechazar } from '../../apoyo/cobros/dependencias-de-rechazos.js';
import { RastroDelRechazo, type LoQuePasa } from '../../apoyo/cobros/rastro-del-rechazo.js';
import { exigirDesdeElInicio } from '../../apoyo/fecha-desde-el-inicio.js';
import { cargosPorNacer, crearCargos } from '../../apoyo/cobros/cargos-por-devolucion.js';
import { avisosDelRechazo } from '../../apoyo/cobros/avisos-del-rechazo.js';
import { anularLoConcedido, type ReciboConSusAplicaciones } from '../../apoyo/cobros/concesiones-del-rechazo.js';
import { soltarCargo } from '../../apoyo/saldo-a-favor/soltar-cargo.js';
import { documentoBloqueado } from '../../apoyo/documentos/dependencias-de-documentos.js';
import { bajandoElDinero, CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeRechazo {
  cobroId: string;
  motivo: string;
  /** La del banco; hoy si no se indica. */
  fecha?: string | undefined;
  cuentaBancariaId?: string | undefined;
  sinDebitoEnElBanco?: boolean | undefined;
  /** Con el turno del cheque abierto: si ya salió de la caja con un depósito o un traslado. */
  yaSalioDeLaCaja?: boolean | undefined;
}

type Recibos = [Cobro, ...Cobro[]];

/**
 * Registra el rechazo de un cheque cobrado (§8.5 de cartera, §24.8-E), en una sola transacción: el débito en Bancos,
 * las aplicaciones de dinero sin vigencia (los cargos vuelven a deber), las retenciones se quedan (V-7), los recibos
 * `rechazado`, auditoría y evento. Un cheque que salió en dos recibos se rechaza entero. Lo que ya se le había devuelto
 * de ese cheque sigue devuelto y se le cobra con un cargo (CXC-5d). No cobra recargo: ese es una nota de débito aparte
 * (VC-P11).
 */
export class RegistrarChequeRechazado extends CasoDeUsoConFuncion<PeticionDeRechazo, CobroConDetalleDto> {
  readonly requisito = bajandoElDinero(requiere('cartera'));

  private readonly rastro: RastroDelRechazo;

  constructor(private readonly dependencias: DependenciasDeRechazar) {
    super(dependencias.guardia);
    this.rastro = new RastroDelRechazo(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoInvalido, BancosNoDisponible y las reglas de `dominio/cobros/errores-de-rechazo`.
   */
  protected async correr(operador: Operador, pedido: PeticionDeRechazo): Promise<CobroConDetalleDto> {
    const motivo = motivoValido(pedido.motivo);
    const recibos = await this.recibosBloqueados(pedido.cobroId);
    const fecha = fechaDelRechazo(recibos, pedido.fecha, await this.dependencias.reloj.hoy(operador));
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, reabreSaldo: true });
    const responsable = await this.dependencias.rechazos.responsableDelTurnoConElCheque(recibos.map(({ id }) => id));
    exigirSalidaDeLaCaja(responsable, pedido.yaSalioDeLaCaja);
    const movimientoDeRechazoId = await this.debitar(operador, { pedido, recibos, fecha });
    const rechazo = {
      cobroIds: recibos.map(({ id }) => id),
      fecha,
      motivo,
      movimientoDeRechazoId,
      declaroQueSalioDeLaCaja: responsable !== null,
    };
    const cargos = await cargosPorNacer(this.dependencias, recibos, fecha);
    await this.revertir(operador, recibos, { rechazo, cargos });
    const detalle = await detalleDelCobro(this.dependencias.lecturas, pedido.cobroId, []);
    const conBancos = await this.dependencias.entorno.bancosActivo(operador);
    return { ...detalle, avisos: avisosDelRechazo({ recibos, detalle, conBancos, cargos }) };
  }

  /** El recibo pedido primero; los demás son del mismo pago. */
  private async recibosBloqueados(cobroId: string): Promise<Recibos> {
    const { rechazos } = this.dependencias;
    const delPago = await rechazos.bloquearElPago(cobroId);
    const pedido = delPago.find(({ id }) => id === cobroId);
    if (!pedido) throw new RecursoNoEncontrado('El cobro');
    const vigentes = recibosDelCheque(pedido, delPago);
    return [pedido, ...vigentes.filter(({ id }) => id !== cobroId)];
  }

  private async debitar(
    operador: Operador,
    { pedido, recibos, fecha }: { pedido: PeticionDeRechazo; recibos: Recibos; fecha: string },
  ): Promise<string | null> {
    const { banco, entorno, lecturas } = this.dependencias;
    const debito = debitoDelRechazo(recibos[0], pedido, await entorno.bancosActivo(operador));
    const clienteNombre = (await lecturas.nombreDelCliente(recibos[0].clienteId)) ?? 'Cliente';
    return debitarElCheque(operador, banco, { debito, recibos, fecha, clienteNombre });
  }

  /** Bloquea los cargos, deja rastro de cómo estaba todo, revierte y avisa a Libro de ventas. */
  private async revertir(operador: Operador, recibos: Recibos, loQuePasa: LoQuePasa): Promise<void> {
    const { rechazo, cargos } = loQuePasa;
    const { rechazos, documentos, publicadorEventos } = this.dependencias;
    const cargoIds = (await rechazos.cargosPagados(rechazo.cobroIds)).sort();
    for (const cargoId of cargoIds) await documentoBloqueado(documentos, cargoId);
    const conSusAplicaciones = await this.conSusAplicaciones(recibos);
    const eventos = await this.rastro.dejar(operador, conSusAplicaciones, loQuePasa);
    await rechazos.rechazar(operador, rechazo);
    const { motivo, fecha } = rechazo;
    const concedido = await anularLoConcedido(this.dependencias, operador, {
      recibos: conSusAplicaciones,
      motivo,
      fecha,
    });
    for (const cargoId of cargoIds) await soltarCargo(this.dependencias, operador, cargoId);
    await crearCargos(this.dependencias, cargos);
    await publicadorEventos.publicar([...eventos, ...concedido]);
  }

  /** Lo que cada recibo tiene vigente; se lee antes de darlo de baja. */
  private async conSusAplicaciones(recibos: Recibos): Promise<ReciboConSusAplicaciones[]> {
    const leidos: ReciboConSusAplicaciones[] = [];
    for (const recibo of recibos) {
      leidos.push({ recibo, aplicaciones: await this.dependencias.anulaciones.aplicacionesVigentes(recibo.id) });
    }
    return leidos;
  }
}
