import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DevolucionNueva } from '../../../dominio/devolucion.js';
import {
  DevolucionDirectaSinSegundaPersona,
  DevolucionRequiereOtraPersona,
} from '../../../dominio/errores-de-saldos.js';
import { DevolucionRegistrada } from '../../../dominio/eventos-de-saldo.js';
import type { DependenciasDeDevolver } from '../../apoyo/devoluciones/dependencias-de-devoluciones.js';
import { ControlDeLaDevolucion, type ControlPreparado } from '../../apoyo/devoluciones/control-de-la-devolucion.js';
import { ExcepcionDelDueno } from '../../apoyo/devoluciones/excepcion-del-dueno.js';
import { destinoDeUnSaldoDevuelto } from '../../../dominio/dinero-de-una-devolucion.js';
import { PagoDeLaDevolucion } from '../../apoyo/devoluciones/pago-de-la-devolucion.js';
import {
  RevisionDeLaDevolucion,
  type DevolucionRevisada,
  type PeticionDeDevolucion,
} from '../../apoyo/devoluciones/revision-de-devolucion.js';
import { devolucionDto, type DevolucionDto } from '../../dto/devolucion.dto.js';
import { bajandoElDinero, CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export type { PeticionDeDevolucion };

/**
 * Devuelve un saldo a favor al cliente (§8.6 de cartera): de recibos con sobrante y de notas sin aplicar. Cada una dice
 * su medio y quién recibió el dinero; con Bancos, el cheque o la nota de débito salen con el concepto «Devoluciones a
 * clientes», y lo demás queda registrado sin movimiento. Lo que nació de un cobro directo (§24.8-E) o lo que Bancos manda
 * aprobar exige otra persona. Todo o nada, en una transacción.
 */
export class RegistrarDevolucion extends CasoDeUsoConFuncion<PeticionDeDevolucion, DevolucionDto> {
  readonly requisito = bajandoElDinero(requiere('cartera'));

  private readonly revision: RevisionDeLaDevolucion;
  private readonly pago: PagoDeLaDevolucion;
  private readonly control: ControlDeLaDevolucion;
  private readonly dueno: ExcepcionDelDueno;

  constructor(private readonly dependencias: DependenciasDeDevolver) {
    super(dependencias.guardia);
    this.revision = new RevisionDeLaDevolucion(dependencias);
    this.pago = new PagoDeLaDevolucion(dependencias);
    this.control = new ControlDeLaDevolucion(dependencias);
    this.dueno = new ExcepcionDelDueno(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, MotivoInvalido, DevolucionSinOrigenes, OrigenDeDevolucionInvalido,
   * MedioDeDevolucionInvalido, DevolucionEnEfectivoRequiereTurno, QuienRecibeObligatorio, CobroSinSaldoAFavor, SaldoAFavorInsuficiente, FechaDeAplicacionInvalida,
   * DevolucionDirectaSinSegundaPersona, DevolucionRequiereOtraPersona, BancosNoDisponible
   */
  protected async correr(operador: Operador, pedido: PeticionDeDevolucion): Promise<DevolucionDto> {
    const revisada = await this.revision.revisar(operador, pedido);
    const autorizada = await this.exigirSegundaPersona(operador, pedido, revisada);
    const { devolucion, cuentaBancariaId } = await this.guardar(operador, { pedido, revisada, autorizada });
    await this.dependencias.publicadorEventos.publicar([evento(operador, devolucion, cuentaBancariaId)]);
    return devolucionDto((await this.dependencias.lecturas.buscar(devolucion.id))!);
  }

  private async exigirSegundaPersona(
    operador: Operador,
    pedido: PeticionDeDevolucion,
    revisada: DevolucionRevisada,
  ): Promise<QuienAutorizo> {
    const preparado = await this.control.preparar(operador, pedido, revisada);
    if (preparado.accion === null) return { autorizacionId: null, laHizoElDueno: false };
    const usada = await this.consumir(operador, pedido, { ...preparado, fecha: revisada.fecha });
    if (usada) return usada;
    throw await this.falta(operador, { pedido, revisada, accion: preparado.accion });
  }

  /** @returns nulo si no trae autorización o no le sirve. */
  private async consumir(
    operador: Operador,
    { autorizacionId }: PeticionDeDevolucion,
    { accion, hash, vetados, fecha }: ControlPreparado & { fecha: string },
  ): Promise<QuienAutorizo | null> {
    const { autorizaciones } = this.dependencias;
    if (autorizacionId === undefined || accion === null) return null;
    const deOtra = { autorizacionId, accion, hash, distintaDe: vetados };
    if (await autorizaciones.consumirDeOtraPersona(operador, deOtra)) return { autorizacionId, laHizoElDueno: false };
    const propia = { autorizacionId, accion, hash, fecha };
    const delDueno = await this.dueno.consumir(operador, autorizaciones, propia);
    return delDueno ? { autorizacionId, laHizoElDueno: true } : null;
  }

  private async falta(operador: Operador, faltante: Faltante): Promise<Error> {
    const { pedido, revisada, accion } = faltante;
    const resumen = await this.control.resumen(operador, pedido, revisada);
    const delDueno = await this.dueno.detalles(operador, { accion, fecha: revisada.fecha });
    const detalles = { accion, resumen, ...delDueno };
    return accion === 'devolver_saldo_directo'
      ? new DevolucionDirectaSinSegundaPersona(detalles)
      : new DevolucionRequiereOtraPersona(detalles);
  }

  private async guardar(operador: Operador, datos: DatosPorGuardar): Promise<Guardada> {
    const { pedido, revisada, autorizada } = datos;
    const { numerador, devoluciones } = this.dependencias;
    const { fecha, motivo, medio, recibidoPor, origenes, clienteNombre, bancosActivo } = revisada;
    const id = crypto.randomUUID();
    const montoCentavos = origenes.reduce((suma, origen) => suma + origen.montoCentavos, 0);
    const { movimientoId, cuentaBancariaId } = await this.pago.pagar(
      operador,
      { ...pedido, medio, bancosActivo },
      { devolucionId: id, fecha, montoCentavos, beneficiario: pedido.beneficiario ?? clienteNombre },
    );
    const { numero, anio } = await numerador.siguiente(fecha);
    const nueva = { id, clienteId: pedido.clienteId, numero, anioDeNumero: anio, fecha, motivo };
    const entrega = { medio, referencia: pedido.referencia ?? null, recibidoPor, ...autorizada };
    const copiados = { nombreDelCliente: clienteNombre, entregadoPor: pedido.entregadoPor ?? null };
    const devolucion = { ...nueva, ...entrega, ...copiados, montoCentavos, movimientoId, origenes };
    await devoluciones.agregar(devolucion);
    return { devolucion, cuentaBancariaId };
  }
}

interface DatosPorGuardar {
  pedido: PeticionDeDevolucion;
  revisada: DevolucionRevisada;
  autorizada: QuienAutorizo;
}

interface QuienAutorizo {
  autorizacionId: string | null;
  laHizoElDueno: boolean;
}

interface Faltante {
  pedido: PeticionDeDevolucion;
  revisada: DevolucionRevisada;
  accion: NonNullable<ControlPreparado['accion']>;
}

interface Guardada {
  devolucion: DevolucionNueva;
  cuentaBancariaId: string | null;
}

const evento = (
  operador: Operador,
  devolucion: DevolucionNueva,
  cuentaBancariaId: string | null,
): DevolucionRegistrada =>
  new DevolucionRegistrada({
    cuentaBancariaId,
    destinoDelDinero: destinoDeUnSaldoDevuelto(devolucion.medio),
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
