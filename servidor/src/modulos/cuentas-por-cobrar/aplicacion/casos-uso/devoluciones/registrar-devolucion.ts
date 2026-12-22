import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import {
  exigirMedioDeDevolucion,
  exigirOrigenesValidos,
  hashDeDevolucionDirecta,
  type DatosDelPago,
  type DevolucionNueva,
  type OrigenDeDevolucion,
} from '../../../dominio/devolucion.js';
import { DevolucionDirectaSinSegundaPersona } from '../../../dominio/errores-de-saldos.js';
import { DevolucionRegistrada } from '../../../dominio/eventos-de-saldo.js';
import { exigirFechaDeSaldo, type CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import type { DependenciasDeDevolver } from '../../apoyo/devoluciones/dependencias-de-devoluciones.js';
import { OrigenesDeDevolucion } from '../../apoyo/devoluciones/origenes-de-devolucion.js';
import { PagoDeLaDevolucion } from '../../apoyo/devoluciones/pago-de-la-devolucion.js';
import { devolucionDto, type DevolucionDto } from '../../dto/devolucion.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface PeticionDeDevolucion extends DatosDelPago {
  clienteId: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
  motivo: string;
  origenes: Array<{ cobroId?: string | undefined; abonoId?: string | undefined; monto: string }>;
  /** A nombre de quién sale el cheque o la nota; el cliente si falta. */
  beneficiario?: string | undefined;
  referencia?: string | undefined;
  /** Del cheque; sí por omisión. */
  noNegociable?: boolean | undefined;
  /** Si el dinero salió de un cobro directo: la autorización de una persona distinta de quien lo cobró. */
  autorizacionId?: string | undefined;
}

interface DevolucionRevisada {
  fecha: string;
  clienteNombre: string;
  motivo: string;
  origenes: OrigenDeDevolucion[];
  cobros: CobroConSaldo[];
}

/**
 * Devuelve un saldo a favor al cliente (§8.6 de cartera): de recibos con sobrante y de notas sin aplicar. Con Bancos el
 * dinero sale por un cheque o una nota de débito con el concepto «Devoluciones a clientes»; sin Bancos queda registrada
 * sin movimiento. Lo que nació de un cobro directo exige otra persona (§24.8-E). Todo o nada, en una transacción.
 */
export class RegistrarDevolucion extends CasoDeUsoConFuncion<PeticionDeDevolucion, DevolucionDto> {
  readonly requisito = requiere('cartera');

  private readonly origenes: OrigenesDeDevolucion;
  private readonly pago: PagoDeLaDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolver) {
    super(dependencias.guardia);
    this.origenes = new OrigenesDeDevolucion(dependencias);
    this.pago = new PagoDeLaDevolucion(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoInvalido, DevolucionSinOrigenes, OrigenDeDevolucionInvalido,
   * MedioDeDevolucionInvalido, CobroSinSaldoAFavor, SaldoAFavorInsuficiente, FechaDeAplicacionInvalida,
   * DevolucionDirectaSinSegundaPersona, BancosNoDisponible
   */
  protected async correr(operador: Operador, pedido: PeticionDeDevolucion): Promise<DevolucionDto> {
    const revisada = await this.revisar(operador, pedido);
    await this.exigirSegundaPersona(operador, pedido, revisada);
    const devolucion = await this.guardar(operador, pedido, revisada);
    await this.dependencias.publicadorEventos.publicar([evento(operador, devolucion)]);
    return devolucionDto((await this.dependencias.lecturas.buscar(devolucion.id))!);
  }

  private async revisar(operador: Operador, pedido: PeticionDeDevolucion): Promise<DevolucionRevisada> {
    const { clientes, entorno, reloj } = this.dependencias;
    const motivo = motivoValido(pedido.motivo);
    const origenes = pedido.origenes.map(({ cobroId, abonoId, monto }) => ({
      cobroId: cobroId ?? null,
      abonoId: abonoId ?? null,
      montoCentavos: aCentavos(monto),
    }));
    exigirOrigenesValidos(origenes);
    const clienteNombre = await clientes.nombreDelCliente(pedido.clienteId);
    if (clienteNombre === null) throw new RecursoNoEncontrado('El cliente');
    exigirMedioDeDevolucion(pedido, await entorno.bancosActivo(operador));
    const { cobros, fechas } = await this.origenes.revisar(pedido.clienteId, origenes);
    const hoy = await reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    exigirFechaDeSaldo(fecha, hoy, fechas);
    return { fecha, clienteNombre, motivo, origenes, cobros };
  }

  private async exigirSegundaPersona(
    operador: Operador,
    pedido: PeticionDeDevolucion,
    revisada: DevolucionRevisada,
  ): Promise<void> {
    const directos = revisada.cobros.filter(({ forma }) => forma === 'directo');
    if (directos.length === 0) return;
    const { clienteId, autorizacionId } = pedido;
    const consumida =
      autorizacionId !== undefined &&
      (await this.dependencias.autorizaciones.consumirDeOtraPersona(operador, {
        autorizacionId,
        hash: hashDeDevolucionDirecta({ clienteId, fecha: revisada.fecha, origenes: revisada.origenes }),
        distintaDe: directos.flatMap(({ creadoPor }) => (creadoPor ? [creadoPor] : [])),
      }));
    if (!consumida) throw new DevolucionDirectaSinSegundaPersona();
  }

  private async guardar(
    operador: Operador,
    pedido: PeticionDeDevolucion,
    revisada: DevolucionRevisada,
  ): Promise<DevolucionNueva> {
    const { numerador, devoluciones } = this.dependencias;
    const { fecha, motivo, origenes, clienteNombre } = revisada;
    const id = crypto.randomUUID();
    const montoCentavos = origenes.reduce((suma, origen) => suma + origen.montoCentavos, 0);
    const movimientoId = await this.pago.pagar(operador, pedido, {
      devolucionId: id,
      fecha,
      montoCentavos,
      beneficiario: pedido.beneficiario ?? clienteNombre,
    });
    const { numero, anio } = await numerador.siguiente(fecha);
    const nueva = { id, clienteId: pedido.clienteId, numero, anioDeNumero: anio, fecha, motivo };
    const devolucion = { ...nueva, montoCentavos, movimientoId, origenes };
    await devoluciones.agregar(devolucion);
    return devolucion;
  }
}

const evento = (operador: Operador, devolucion: DevolucionNueva): DevolucionRegistrada =>
  new DevolucionRegistrada({
    empresaId: operador.empresaId,
    devolucionId: devolucion.id,
    clienteId: devolucion.clienteId,
    fecha: devolucion.fecha,
    montoCentavos: devolucion.montoCentavos,
    movimientoId: devolucion.movimientoId,
    origenes: devolucion.origenes,
  });
