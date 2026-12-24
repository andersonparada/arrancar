import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { CLAVE_DE_ANULACION_DE_APERTURA } from '../../../dominio/anulacion-de-apertura.js';
import type { Movimiento } from '../../../dominio/movimiento.js';
import { numerarSiCorresponde } from '../../numeracion-de-comprobantes.js';
import type { OrigenDeMovimiento } from '../../../dominio/origen-de-movimiento.js';
import type { MovimientoDto } from '../../dto/movimiento.dto.js';
import type { PoliticaDeMismaFechaEnAnulacion } from '../../puertos/politica-de-misma-fecha-en-anulacion.js';
import { movimientoExistente, type DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

/** Lo que usa `AnularMovimiento`: lo de los movimientos, más la política de misma fecha. */
export interface DependenciasDeAnularMovimiento extends DependenciasDeMovimientos {
  politicaDeMismaFecha: PoliticaDeMismaFechaEnAnulacion;
  reloj: Reloj;
}

interface AnulacionDeMovimiento {
  movimientoId: string;
  motivo: string;
  /** La fecha del inverso; la escribe el usuario, por omisión hoy. No puede ser anterior a la del original. */
  fecha?: string;
  /** Solo por una orden: se usa la `fecha` pedida o se rechaza, sin aplicar «misma fecha». */
  fechaExacta?: true | undefined;
  /** El módulo de origen que pide la anulación por una orden: no recibe su propio aviso (CP4). */
  pedidoPor?: OrigenDeMovimiento;
}

/** Quién debe el dinero de un depósito en tránsito rechazado; las demás partidas de apertura lo dejan en `null`. */
interface ModoDeApertura {
  pagador: string | null;
}

const AUDITORIA = { recurso: 'bancos.movimientos', accion: 'anular' } as const;

/**
 * Anula una nota suelta: crea su movimiento inverso (crédito ↔ débito), enlazado al original, que
 * queda marcado «revertido». Nada se borra. Queda en la auditoría tal como estaba. También anula una partida de la carga
 * inicial (`anularPartidaDeApertura`): siempre con inverso, con la fecha posterior al corte y el concepto «Partidas de
 * apertura anuladas».
 */
export class AnularMovimiento {
  constructor(private readonly dependencias: DependenciasDeAnularMovimiento) {}

  /**
   * @throws MovimientoAnulado o MovimientoYaRevertido si ya no estaba vigente; MotivoDeAnulacionInvalido si falta el motivo.
   * @throws MovimientoDeTransferencia o MovimientoDeCheque si no es una nota suelta; NoEsUnaNota si es el saldo inicial.
   * @throws FechaDeReversionAnterior si la fecha del inverso es anterior a la del original.
   * @throws SaldoInsuficiente si el inverso deja la cuenta en negativo sin sobregiro permitido.
   * @throws ModuloDeOrigenInactivo o lo que rechace el módulo de origen si es de otro módulo o está marcado (CP4).
   */
  ejecutar(operador: Operador, solicitud: AnulacionDeMovimiento): Promise<MovimientoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, solicitud));
  }

  /**
   * Anula un depósito o débito en tránsito o un error del banco de la carga inicial (§5.3). Corre dentro de la unidad de
   * trabajo de quien lo llama.
   * @throws NoSeAnulaElSaldoDelBanco, ElPosfechadoSeAnulaComoCheque, PartidaDeAperturaNoEncontrada, InversoDentroDeLaApertura
   *   y los de `ejecutar`.
   */
  anularPartidaDeApertura(
    operador: Operador,
    solicitud: AnulacionDeMovimiento & ModoDeApertura,
  ): Promise<MovimientoDto> {
    return this.anular(operador, solicitud, { pagador: solicitud.pagador });
  }

  private async anular(
    operador: Operador,
    solicitud: AnulacionDeMovimiento,
    apertura?: ModoDeApertura,
  ): Promise<MovimientoDto> {
    const { movimientoId, motivo, pedidoPor } = solicitud;
    const { repositorio, consultas, reglas, correlativos } = this.dependencias;
    const movimiento = await movimientoExistente(repositorio, movimientoId);
    if (!apertura) movimiento.exigirClase(false);
    const anterior = await consultas.obtener(movimientoId);
    const fechaDelInverso = await this.fechaPedida(operador, anterior, { ...solicitud, deLaApertura: !!apertura });
    await this.revisarAntesDeAnular(operador, anterior, { motivo, fecha: fechaDelInverso, pedidoPor });
    const inverso = await this.revertir(operador, movimiento, { motivo, fecha: fechaDelInverso, apertura });
    const { cuentaBancariaId } = movimiento.instantanea();
    await reglas.revisar(operador, {
      cuentaBancariaId,
      fechas: [fechaDelInverso],
      diferencia: inverso.efectoEnCentavos,
    });
    await numerarSiCorresponde(correlativos, inverso);
    await repositorio.guardar(movimiento);
    await repositorio.agregar(inverso);
    await this.dejarRastro(operador, anterior, { movimiento, inverso, fecha: fechaDelInverso, motivo });
    return consultas.obtener(movimientoId);
  }

  /** La auditoría con el movimiento como estaba y el aviso a Contabilidad, en la misma transacción. */
  private async dejarRastro(
    operador: Operador,
    anterior: MovimientoDto,
    datos: { movimiento: Movimiento; inverso: Movimiento; fecha: string; motivo: string },
  ): Promise<void> {
    const { movimiento, inverso, fecha, motivo } = datos;
    const { auditoria, eventos } = this.dependencias;
    const { motivoDeReversion } = movimiento.instantanea();
    await auditoria.registrar({ ...AUDITORIA, registroId: anterior.id, anterior, motivo: motivoDeReversion });
    await eventos.anulado(operador, anterior, { forma: 'con_inverso', fecha, inversoId: inverso.id.valor, motivo });
  }

  /**
   * El módulo de origen revisa la anulación y, si el cargo tiene cuotas, ninguna puede estar ya facturada; sus cuotas se
   * quitan porque nunca llegarán al emisor.
   */
  private async revisarAntesDeAnular(
    operador: Operador,
    movimiento: MovimientoDto,
    datos: Pick<AnulacionDeMovimiento, 'motivo' | 'fecha' | 'pedidoPor'>,
  ): Promise<void> {
    await this.revisarElOrigen(operador, movimiento, datos);
    await this.dependencias.cuotas.exigirSinFacturar(movimiento.id);
    await this.dependencias.cuotas.quitar(operador, movimiento.id);
  }

  private async revertir(
    operador: Operador,
    movimiento: Movimiento,
    { motivo, fecha, apertura }: { motivo: string; fecha: string; apertura?: ModoDeApertura },
  ): Promise<Movimiento> {
    if (!apertura) return movimiento.revertir(fecha, motivo);
    const concepto = await this.dependencias.conceptos.deSistema(operador, CLAVE_DE_ANULACION_DE_APERTURA);
    return movimiento.revertirPartidaDeApertura(fecha, motivo, {
      conceptoId: concepto.id.valor,
      pagador: apertura.pagador,
    });
  }

  /** Si el movimiento es de otro módulo o está marcado, ese módulo revisa la anulación (con inverso) antes de hacerla. */
  private revisarElOrigen(
    operador: Operador,
    movimiento: MovimientoDto,
    { motivo, fecha, pedidoPor }: Pick<AnulacionDeMovimiento, 'motivo' | 'fecha' | 'pedidoPor'>,
  ): Promise<void> {
    return this.dependencias.revisor.revisar(operador, {
      movimiento,
      cambio: 'anular',
      formaDeAnulacion: 'con_inverso',
      motivo,
      fecha,
      pedidoPor,
    });
  }

  /** La fecha exacta que pide otro módulo o, sin ella, la que resulte de `fechaDelInverso`; nunca en un mes cerrado. */
  private async fechaPedida(
    operador: Operador,
    original: MovimientoDto,
    { fecha, fechaExacta, deLaApertura }: AnulacionDeMovimiento & { deLaApertura: boolean },
  ): Promise<string> {
    const elegida =
      fechaExacta && fecha ? fecha : await this.fechaDelInverso(operador, original, { fecha, deLaApertura });
    await this.dependencias.reglas.exigirInversoEnPeriodoAbierto(operador, elegida);
    return elegida;
  }

  /**
   * Por omisión, la fecha del inverso es la que escribió el usuario (hoy si no escribió ninguna).
   * Con `bancos.anulaciones.misma_fecha` activa y el mes del original sin conciliar ni cerrado en Contabilidad, se usa
   * la fecha del original en su lugar. La de una partida de la carga inicial siempre es posterior al corte.
   */
  private async fechaDelInverso(
    operador: Operador,
    original: MovimientoDto,
    { fecha, deLaApertura }: { fecha?: string | undefined; deLaApertura: boolean },
  ): Promise<string> {
    const { reloj, reglas } = this.dependencias;
    if (deLaApertura) {
      const elegida = fecha ?? (await reloj.hoy(operador));
      await reglas.revisarElInversoDeApertura(operador, elegida);
      return elegida;
    }
    if (await this.admiteLaFechaDelOriginal(operador, original)) return original.fecha;
    return fecha ?? (await reloj.hoy(operador));
  }

  private async admiteLaFechaDelOriginal(operador: Operador, original: MovimientoDto): Promise<boolean> {
    const { consultas, politicaDeMismaFecha, reglas } = this.dependencias;
    const conciliadaHasta = await consultas.conciliadaHasta(original.cuentaBancariaId);
    if (conciliadaHasta !== null && original.fecha <= conciliadaHasta) return false;
    if (!(await politicaDeMismaFecha.aplica(operador))) return false;
    return !(await reglas.periodoContableCerrado(operador, original.fecha));
  }
}
