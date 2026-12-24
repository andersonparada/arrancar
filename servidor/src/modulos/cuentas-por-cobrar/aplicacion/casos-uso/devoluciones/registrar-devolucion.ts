import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DevolucionNueva } from '../../../dominio/devolucion.js';
import {
  DevolucionDirectaSinSegundaPersona,
  DevolucionRequiereOtraPersona,
} from '../../../dominio/errores-de-saldos.js';
import { DevolucionRegistrada } from '../../../dominio/eventos-de-saldo.js';
import type { DependenciasDeDevolver } from '../../apoyo/devoluciones/dependencias-de-devoluciones.js';
import { ControlDeLaDevolucion } from '../../apoyo/devoluciones/control-de-la-devolucion.js';
import { PagoDeLaDevolucion } from '../../apoyo/devoluciones/pago-de-la-devolucion.js';
import {
  RevisionDeLaDevolucion,
  type DevolucionRevisada,
  type PeticionDeDevolucion,
} from '../../apoyo/devoluciones/revision-de-devolucion.js';
import { devolucionDto, type DevolucionDto } from '../../dto/devolucion.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export type { PeticionDeDevolucion };

/**
 * Devuelve un saldo a favor al cliente (§8.6 de cartera): de recibos con sobrante y de notas sin aplicar. Cada una dice
 * su medio y quién recibió el dinero; con Bancos, el cheque o la nota de débito salen con el concepto «Devoluciones a
 * clientes», y lo demás queda registrado sin movimiento. Lo que nació de un cobro directo (§24.8-E) o lo que Bancos manda
 * aprobar exige otra persona. Todo o nada, en una transacción.
 */
export class RegistrarDevolucion extends CasoDeUsoConFuncion<PeticionDeDevolucion, DevolucionDto> {
  readonly requisito = requiere('cartera');

  private readonly revision: RevisionDeLaDevolucion;
  private readonly pago: PagoDeLaDevolucion;
  private readonly control: ControlDeLaDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolver) {
    super(dependencias.guardia);
    this.revision = new RevisionDeLaDevolucion(dependencias);
    this.pago = new PagoDeLaDevolucion(dependencias);
    this.control = new ControlDeLaDevolucion(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoInvalido, DevolucionSinOrigenes, OrigenDeDevolucionInvalido,
   * MedioDeDevolucionInvalido, DevolucionEnEfectivoRequiereTurno, QuienRecibeObligatorio, CobroSinSaldoAFavor, SaldoAFavorInsuficiente, FechaDeAplicacionInvalida,
   * DevolucionDirectaSinSegundaPersona, DevolucionRequiereOtraPersona, BancosNoDisponible
   */
  protected async correr(operador: Operador, pedido: PeticionDeDevolucion): Promise<DevolucionDto> {
    const revisada = await this.revision.revisar(operador, pedido);
    const autorizacionId = await this.exigirSegundaPersona(operador, pedido, revisada);
    const devolucion = await this.guardar(operador, { pedido, revisada, autorizacionId });
    await this.dependencias.publicadorEventos.publicar([evento(operador, devolucion)]);
    return devolucionDto((await this.dependencias.lecturas.buscar(devolucion.id))!);
  }

  /** @returns la autorización que se usó; nulo si la puede registrar una sola persona. */
  private async exigirSegundaPersona(
    operador: Operador,
    pedido: PeticionDeDevolucion,
    revisada: DevolucionRevisada,
  ): Promise<string | null> {
    const { accion, hash, vetados } = await this.control.preparar(operador, pedido, revisada);
    if (accion === null) return null;
    const { autorizacionId } = pedido;
    const consumida =
      autorizacionId !== undefined &&
      (await this.dependencias.autorizaciones.consumirDeOtraPersona(operador, {
        autorizacionId,
        accion,
        hash,
        distintaDe: vetados,
      }));
    if (consumida) return autorizacionId;
    const detalles = { accion, resumen: await this.control.resumen(operador, pedido, revisada) };
    if (accion === 'devolver_saldo_directo') throw new DevolucionDirectaSinSegundaPersona(detalles);
    throw new DevolucionRequiereOtraPersona(detalles);
  }

  private async guardar(operador: Operador, datos: DatosPorGuardar): Promise<DevolucionNueva> {
    const { pedido, revisada, autorizacionId } = datos;
    const { numerador, devoluciones } = this.dependencias;
    const { fecha, motivo, medio, recibidoPor, origenes, clienteNombre, bancosActivo } = revisada;
    const id = crypto.randomUUID();
    const montoCentavos = origenes.reduce((suma, origen) => suma + origen.montoCentavos, 0);
    const movimientoId = await this.pago.pagar(
      operador,
      { ...pedido, medio, bancosActivo },
      { devolucionId: id, fecha, montoCentavos, beneficiario: pedido.beneficiario ?? clienteNombre },
    );
    const { numero, anio } = await numerador.siguiente(fecha);
    const nueva = { id, clienteId: pedido.clienteId, numero, anioDeNumero: anio, fecha, motivo };
    const entrega = { medio, referencia: pedido.referencia ?? null, recibidoPor, autorizacionId };
    const devolucion = { ...nueva, ...entrega, montoCentavos, movimientoId, origenes };
    await devoluciones.agregar(devolucion);
    return devolucion;
  }
}

interface DatosPorGuardar {
  pedido: PeticionDeDevolucion;
  revisada: DevolucionRevisada;
  autorizacionId: string | null;
}

const evento = (operador: Operador, devolucion: DevolucionNueva): DevolucionRegistrada =>
  new DevolucionRegistrada({
    empresaId: operador.empresaId,
    devolucionId: devolucion.id,
    clienteId: devolucion.clienteId,
    fecha: devolucion.fecha,
    montoCentavos: devolucion.montoCentavos,
    medio: devolucion.medio,
    referencia: devolucion.referencia,
    movimientoId: devolucion.movimientoId,
    origenes: devolucion.origenes,
  });
