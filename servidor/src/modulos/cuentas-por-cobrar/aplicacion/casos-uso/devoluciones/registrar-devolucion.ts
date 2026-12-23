import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { hashDeDevolucionDirecta, type DevolucionNueva } from '../../../dominio/devolucion.js';
import { DevolucionDirectaSinSegundaPersona } from '../../../dominio/errores-de-saldos.js';
import { DevolucionRegistrada } from '../../../dominio/eventos-de-saldo.js';
import type { DependenciasDeDevolver } from '../../apoyo/devoluciones/dependencias-de-devoluciones.js';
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
 * clientes», y lo demás queda registrado sin movimiento. Lo que nació de un cobro directo exige otra persona
 * (§24.8-E). Todo o nada, en una transacción.
 */
export class RegistrarDevolucion extends CasoDeUsoConFuncion<PeticionDeDevolucion, DevolucionDto> {
  readonly requisito = requiere('cartera');

  private readonly revision: RevisionDeLaDevolucion;
  private readonly pago: PagoDeLaDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolver) {
    super(dependencias.guardia);
    this.revision = new RevisionDeLaDevolucion(dependencias);
    this.pago = new PagoDeLaDevolucion(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoInvalido, DevolucionSinOrigenes, OrigenDeDevolucionInvalido,
   * MedioDeDevolucionInvalido, DevolucionEnEfectivoRequiereTurno, QuienRecibeObligatorio, CobroSinSaldoAFavor, SaldoAFavorInsuficiente, FechaDeAplicacionInvalida,
   * DevolucionDirectaSinSegundaPersona, BancosNoDisponible
   */
  protected async correr(operador: Operador, pedido: PeticionDeDevolucion): Promise<DevolucionDto> {
    const revisada = await this.revision.revisar(operador, pedido);
    const autorizacionId = await this.exigirSegundaPersona(operador, pedido, revisada);
    const devolucion = await this.guardar(operador, { pedido, revisada, autorizacionId });
    await this.dependencias.publicadorEventos.publicar([evento(operador, devolucion)]);
    return devolucionDto((await this.dependencias.lecturas.buscar(devolucion.id))!);
  }

  /** @returns la autorización que se usó; nulo si el dinero no salió de un cobro directo. */
  private async exigirSegundaPersona(
    operador: Operador,
    pedido: PeticionDeDevolucion,
    { fecha, medio, origenes, cobros }: DevolucionRevisada,
  ): Promise<string | null> {
    const directos = cobros.filter(({ forma }) => forma === 'directo');
    if (directos.length === 0) return null;
    const { clienteId, autorizacionId } = pedido;
    const consumida =
      autorizacionId !== undefined &&
      (await this.dependencias.autorizaciones.consumirDeOtraPersona(operador, {
        autorizacionId,
        hash: hashDeDevolucionDirecta({ clienteId, fecha, medio, origenes }),
        distintaDe: directos.flatMap(({ creadoPor }) => (creadoPor ? [creadoPor] : [])),
      }));
    if (!consumida) throw new DevolucionDirectaSinSegundaPersona();
    return autorizacionId;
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
