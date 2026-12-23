import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { debitoDelRechazo, fechaDelRechazo, recibosDelCheque } from '../../../dominio/cobros/cheque-rechazado.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import { CobroConDevoluciones } from '../../../dominio/cobros/errores-de-rechazo.js';
import type { CobroConDetalleDto } from '../../dto/cobro.dto.js';
import { debitarElCheque } from '../../apoyo/cobros/debito-del-cheque.js';
import { detalleDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import type { DependenciasDeRechazar } from '../../apoyo/cobros/dependencias-de-rechazos.js';
import { RastroDelRechazo } from '../../apoyo/cobros/rastro-del-rechazo.js';
import { avisosDelRechazo } from '../../apoyo/cobros/avisos-del-rechazo.js';
import type { RechazoPorGuardar } from '../../puertos/puertos-de-rechazos.js';
import { documentoBloqueado } from '../../apoyo/documentos/dependencias-de-documentos.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeRechazo {
  cobroId: string;
  motivo: string;
  /** La del banco; hoy si no se indica. */
  fecha?: string | undefined;
  cuentaBancariaId?: string | undefined;
  sinDebitoEnElBanco?: boolean | undefined;
}

type Recibos = [Cobro, ...Cobro[]];

/**
 * Registra el rechazo de un cheque cobrado (§8.5 de cartera, §24.8-E), en una sola transacción: el débito en Bancos,
 * las aplicaciones de dinero sin vigencia (los cargos vuelven a deber), las retenciones se quedan (V-7), los recibos
 * `rechazado`, auditoría y evento. Un cheque que salió en dos recibos se rechaza entero. No cobra recargo: ese es una
 * nota de débito aparte (VC-P11).
 */
export class RegistrarChequeRechazado extends CasoDeUsoConFuncion<PeticionDeRechazo, CobroConDetalleDto> {
  readonly requisito = requiere('cartera');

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
    const movimientoDeRechazoId = await this.debitar(operador, { pedido, recibos, fecha });
    const rechazo = { cobroIds: recibos.map(({ id }) => id), fecha, motivo, movimientoDeRechazoId };
    await this.revertir(operador, recibos, rechazo);
    const detalle = await detalleDelCobro(this.dependencias.lecturas, pedido.cobroId, []);
    return { ...detalle, avisos: avisosDelRechazo(recibos, detalle) };
  }

  /** El recibo pedido primero; los demás son del mismo pago. */
  private async recibosBloqueados(cobroId: string): Promise<Recibos> {
    const { rechazos } = this.dependencias;
    const delPago = await rechazos.bloquearElPago(cobroId);
    const pedido = delPago.find(({ id }) => id === cobroId);
    if (!pedido) throw new RecursoNoEncontrado('El cobro');
    const vigentes = recibosDelCheque(pedido, delPago);
    if (await rechazos.tienenDevoluciones(vigentes.map(({ id }) => id))) throw new CobroConDevoluciones();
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
  private async revertir(operador: Operador, recibos: Recibos, rechazo: RechazoPorGuardar): Promise<void> {
    const { rechazos, documentos } = this.dependencias;
    const cargoIds = (await rechazos.cargosPagados(rechazo.cobroIds)).sort();
    for (const cargoId of cargoIds) await documentoBloqueado(documentos, cargoId);
    const eventos = await this.rastro.dejar(operador, recibos, rechazo);
    await rechazos.rechazar(operador, rechazo);
    await this.rastro.auditarConcesiones(await rechazos.anularConcesiones(operador, rechazo), rechazo.motivo);
    await this.soltarLosCargos(operador, cargoIds);
    await this.dependencias.publicadorEventos.publicar(eventos);
  }

  /** Un cargo que se quedó sin movimientos vuelve a estar pendiente en Libro de ventas. */
  private async soltarLosCargos(operador: Operador, cargoIds: readonly string[]): Promise<void> {
    const { documentos, movimientos, libro } = this.dependencias;
    for (const cargoId of cargoIds) {
      const cargo = await documentoBloqueado(documentos, cargoId);
      if (cargo.estado !== 'vigente' || !cargo.documentoId) continue;
      if (!(await movimientos.tieneMovimientosVigentes(cargo))) await libro.marcar(operador, cargo.documentoId, false);
    }
  }
}
