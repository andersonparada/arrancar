import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import type { Devolucion } from '../../../dominio/devolucion.js';
import {
  DevolucionDeReciboDepositado,
  DevolucionDeMercaderia,
  DevolucionYaAnulada,
} from '../../../dominio/errores-de-saldos.js';
import { DevolucionAnulada } from '../../../dominio/eventos-de-saldo.js';
import { anularCargos, cargosSinMovimientos } from '../../apoyo/devoluciones/cargos-de-la-devolucion.js';
import {
  RECURSO_DE_DEVOLUCIONES,
  type DependenciasDeDevolver,
} from '../../apoyo/devoluciones/dependencias-de-devoluciones.js';
import { devolucionDto, type DevolucionDto } from '../../dto/devolucion.dto.js';
import { bajandoElDinero, CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

/**
 * Anula una devolución: anula en Bancos el cheque o la nota y devuelve el saldo a favor a sus recibos y notas. Queda
 * anulada con su motivo y en la auditoría con lo que era; nunca se borra. Si de ella nacieron cargos al rechazarse un
 * cheque (CXC-5d), se anulan con ella.
 */
export class AnularDevolucion extends CasoDeUsoConFuncion<{ id: string; motivo: string }, DevolucionDto> {
  readonly requisito = bajandoElDinero(requiere('cartera'));

  constructor(private readonly dependencias: DependenciasDeDevolver) {
    super(dependencias.guardia);
  }

  /**
   * @throws MotivoInvalido, RecursoNoEncontrado, DevolucionYaAnulada, DevolucionDeReciboDepositado,
   * DevolucionConCargoMovido, BancosNoDisponible
   */
  protected async correr(operador: Operador, pedido: { id: string; motivo: string }): Promise<DevolucionDto> {
    const motivo = motivoValido(pedido.motivo);
    const { devoluciones, lecturas, publicadorEventos, reloj } = this.dependencias;
    const devolucion = await devoluciones.bloquear(pedido.id);
    if (!devolucion) throw new RecursoNoEncontrado('La devolución');
    if (devolucion.estado === 'anulado') throw new DevolucionYaAnulada();
    if (devolucion.devolucionDeVentaId) throw new DevolucionDeMercaderia();
    // Antes de mirar los depósitos: un depósito de esos recibos a la vez termina primero.
    await this.bloquearRecibos(devolucion);
    const efectivo = devolucion.medio === 'efectivo';
    if (efectivo && (await devoluciones.tieneReciboDepositadoDespues(devolucion.id))) {
      throw new DevolucionDeReciboDepositado();
    }
    const cargos = await cargosSinMovimientos(this.dependencias, devolucion.id);
    const fechaDeAnulacion = await reloj.hoy(operador);
    await this.auditar(devolucion.id, motivo);
    await this.anularEnBancos(operador, devolucion, { motivo, fecha: fechaDeAnulacion });
    await devoluciones.anular(devolucion.id, { anuladoPor: operador.usuarioId, motivo });
    const cargosAnulados = await anularCargos(this.dependencias, operador, { cargos, motivo });
    await publicadorEventos.publicar([evento(operador, devolucion, { fechaDeAnulacion, cargosAnulados })]);
    return devolucionDto((await lecturas.buscar(pedido.id))!);
  }

  /** En orden de id, como al registrar, para no cruzarse con otra operación. */
  private async bloquearRecibos({ origenes }: Devolucion): Promise<void> {
    const cobroIds = origenes.flatMap(({ cobroId }) => (cobroId ? [cobroId] : []));
    for (const cobroId of cobroIds.sort()) await this.dependencias.saldos.bloquear(cobroId);
  }

  private async auditar(id: string, motivo: string): Promise<void> {
    const { lecturas, auditoria } = this.dependencias;
    await auditoria.registrar({
      recurso: RECURSO_DE_DEVOLUCIONES,
      registroId: id,
      accion: 'anular',
      anterior: devolucionDto((await lecturas.buscar(id))!),
      motivo,
    });
  }

  private async anularEnBancos(
    operador: Operador,
    { id, movimientoId }: Devolucion,
    { motivo, fecha }: { motivo: string; fecha: string },
  ): Promise<void> {
    if (movimientoId === null) return;
    await this.dependencias.banco.anular(operador, { documentoId: id, movimientoId, motivo, fecha });
  }
}

type Baja = Pick<EventosDominio['cuentas-por-cobrar.devolucion_anulada'], 'fechaDeAnulacion' | 'cargosAnulados'>;

const evento = (operador: Operador, devolucion: Devolucion, baja: Baja): DevolucionAnulada =>
  new DevolucionAnulada({
    empresaId: operador.empresaId,
    devolucionId: devolucion.id,
    clienteId: devolucion.clienteId,
    fecha: devolucion.fecha,
    montoCentavos: devolucion.montoCentavos,
    medio: devolucion.medio,
    referencia: devolucion.referencia,
    movimientoId: devolucion.movimientoId,
    origenes: devolucion.origenes,
    ...baja,
  });
