import { cuentaEsTarjeta } from '../../cuenta-de-tarjeta.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MovimientoDto, SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import { aCentavos } from '../../../dominio/centavos.js';
import { copiarConversion } from '../../../dominio/conversion-de-movimiento.js';
import type { Movimiento } from '../../../dominio/movimiento.js';
import { NotaNoMarcable } from '../../../dominio/errores-de-origen.js';
import { TIPO_TARJETA } from '../../../dominio/datos-de-tarjeta.js';
import { InteresesNoAplicanATarjeta } from '../../../dominio/errores-de-tarjeta.js';
import { exigirParteAdmitida } from '../../../dominio/partes-en-tarjeta.js';
import { exigirInteresesCoherentes } from '../../../dominio/intereses.js';
import { exigirCorreccionSinAprobacion } from '../../correccion-sin-aprobacion.js';
import { numerarSiCorresponde } from '../../numeracion-de-comprobantes.js';
import { movimientoExistente, type DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

interface CorreccionDeMovimiento {
  movimientoId: string;
  solicitud: SolicitudDeMovimiento;
  /** Si quien pide la corrección espera que sea el saldo inicial de la cuenta (o una nota, si es `false`). */
  esSaldoInicial: boolean;
}

/**
 * Corrige un movimiento vigente; su cuenta no cambia. Deja en la auditoría cómo estaba antes. Conserva su
 * número, salvo que la nota cambie de tipo (crédito ↔ débito): entonces toma el siguiente de su nuevo tipo y
 * el número anterior queda como hueco, que la auditoría explica.
 */
export class ActualizarMovimiento {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * @throws TipoDeCambioNoDisponible o TipoAnteriorSinConfirmar si cambia la fecha o el monto de una cuenta en moneda extranjera.
   * @throws MovimientoAnulado si está anulado; NoEsUnaNota o NoEsUnSaldoInicial si no es de la clase esperada.
   * @throws ModuloDeOrigenInactivo o lo que rechace el módulo de origen si es de otro módulo o está marcado (CP4);
   *   MovimientoDeOtroModulo si lo generó otro módulo y su módulo no lo rechazó.
   * @throws CorreccionRequiereAprobacion si sube el monto o cambia el beneficiario de una nota que pide aprobación.
   * @throws ParteNoAdmitidaEnTarjeta si corrige el saldo global de una tarjeta de crédito.
   * @throws SaldoInicialRepetido, SaldoInicialNoEsElPrimero, MovimientoAntesDelSaldoInicial o SaldoInsuficiente.
   */
  ejecutar(
    operador: Operador,
    { movimientoId, solicitud, esSaldoInicial }: CorreccionDeMovimiento,
  ): Promise<MovimientoDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const movimiento = await movimientoExistente(repositorio, movimientoId);
      movimiento.exigirClase(esSaldoInicial);
      const anterior = await consultas.obtener(movimientoId);
      await this.dependencias.revisor.revisar(operador, { movimiento: anterior, cambio: 'corregir' });
      await this.dependencias.cuotas.exigirSinFacturar(movimientoId);
      await this.corregirYGuardar(operador, movimiento, { solicitud, marcada: anterior.marcadaParaModulo !== null });
      await this.repartirEnCuotas(operador, movimiento, solicitud);
      await auditoria.registrar({
        recurso: 'bancos.movimientos',
        registroId: movimientoId,
        accion: 'corregir',
        anterior,
      });
      const corregido = await consultas.obtener(movimientoId);
      await this.dependencias.eventos.corregido(operador, anterior, corregido);
      return corregido;
    });
  }

  /** Las cuotas se rehacen con el monto corregido; sin `cuotas` en la solicitud, el cargo deja de estar en cuotas. */
  private async repartirEnCuotas(operador: Operador, movimiento: Movimiento, solicitud: SolicitudDeMovimiento) {
    const { cuentaBancariaId, id, monto, tipo, saldoInicial } = movimiento.instantanea();
    const { cuotas } = this.dependencias;
    const { tipo: tipoDeCuenta } = await this.dependencias.consultas.perfilDe(cuentaBancariaId);
    const cuentaEsTarjeta = tipoDeCuenta === TIPO_TARJETA;
    if (saldoInicial) exigirParteAdmitida('saldo_global', cuentaEsTarjeta);
    cuotas.exigirQueSeAdmitan(solicitud.cuotas, { cuentaEsTarjeta, tipo, saldoInicial, deOtroModulo: false });
    await cuotas.registrar(operador, { movimientoId: id.valor, monto, cantidad: solicitud.cuotas });
  }

  private async corregirYGuardar(
    operador: Operador,
    movimiento: Movimiento,
    { solicitud, marcada }: { solicitud: SolicitudDeMovimiento; marcada: boolean },
  ) {
    const { repositorio, reglas } = this.dependencias;
    const efectoAnterior = movimiento.efectoEnCentavos;
    const { fecha: fechaAnterior, tipo: tipoAnterior } = movimiento.instantanea();
    const conceptoId = await this.conceptoRevisado(operador, movimiento, { solicitud, marcada });
    const conversion = await this.conversionDeLaCorreccion(movimiento, solicitud);
    const terceroId = await this.terceroRevisado(movimiento, { solicitud, marcada });
    movimiento.corregir({ ...solicitud, conceptoId, terceroId }, conversion);
    if (solicitud.tipo !== tipoAnterior) await numerarSiCorresponde(this.dependencias.correlativos, movimiento);
    const { cuentaBancariaId, fecha, saldoInicial } = movimiento.instantanea();
    await reglas.revisar(operador, {
      cuentaBancariaId,
      movimientoId: movimiento.id.valor,
      queda: { fecha, saldoInicial },
      fechas: [fechaAnterior, fecha],
      diferencia: movimiento.efectoEnCentavos - efectoAnterior,
    });
    await repositorio.guardar(movimiento);
  }

  /** El que se pide, ya revisado; `undefined` conserva el que había. La nota marcada no lleva. */
  private async terceroRevisado(
    movimiento: Movimiento,
    { solicitud, marcada }: { solicitud: SolicitudDeMovimiento; marcada: boolean },
  ): Promise<string | null | undefined> {
    if (marcada) return null;
    await this.dependencias.terceros.exigirElegible(solicitud.terceroId, movimiento.instantanea().terceroId);
    return solicitud.terceroId;
  }

  /**
   * Corregir la fecha o el monto vuelve a calcular el tipo y el equivalente en quetzales (§7.2 punto 2); si ninguno de los
   * dos cambia, el movimiento conserva los suyos.
   */
  private conversionDeLaCorreccion(movimiento: Movimiento, solicitud: SolicitudDeMovimiento) {
    const actual = movimiento.instantanea();
    if (actual.fecha === solicitud.fecha && aCentavos(actual.monto) === aCentavos(solicitud.monto)) {
      return Promise.resolve(copiarConversion(actual));
    }
    const { fecha, monto, confirmarTipoAnterior } = solicitud;
    return this.dependencias.conversion.delMovimiento({
      cuentaBancariaId: actual.cuentaBancariaId,
      fecha,
      monto,
      confirmarTipoAnterior,
    });
  }

  /** El concepto con el que queda la corrección, ya revisado con los intereses y con la aprobación (Q-A8). */
  private async conceptoRevisado(
    operador: Operador,
    movimiento: Movimiento,
    { solicitud, marcada }: { solicitud: SolicitudDeMovimiento; marcada: boolean },
  ): Promise<string> {
    const { conceptoId, pideIntereses, pideAprobacion } = await this.conceptoDeLaCorreccion(operador, movimiento, {
      solicitud,
      marcada,
    });
    exigirInteresesCoherentes(solicitud, pideIntereses);
    const { cuentaBancariaId } = movimiento.instantanea();
    const { tipo } = await this.dependencias.consultas.perfilDe(cuentaBancariaId);
    if (tipo === TIPO_TARJETA) {
      if (pideIntereses) throw new InteresesNoAplicanATarjeta();
      return conceptoId;
    }
    await exigirCorreccionSinAprobacion(this.dependencias.aprobaciones, operador, {
      anterior: movimiento.instantanea(),
      nueva: { ...solicitud, pideElConcepto: pideAprobacion },
    });
    return conceptoId;
  }

  /**
   * El saldo inicial y la nota marcada conservan su concepto de sistema (la marca solo se quita con «Desmarcar»); una
   * nota lleva el elegido, que se revisa con su nuevo tipo.
   */
  private async conceptoDeLaCorreccion(
    operador: Operador,
    movimiento: Movimiento,
    { solicitud, marcada }: { solicitud: SolicitudDeMovimiento; marcada: boolean },
  ): Promise<{ conceptoId: string; pideIntereses: boolean; pideAprobacion: boolean }> {
    const { conceptoId: actual, saldoInicial, tipo, cuentaBancariaId } = movimiento.instantanea();
    if (marcada && solicitud.tipo !== tipo) throw new NotaNoMarcable();
    if (saldoInicial) return { conceptoId: actual, pideIntereses: false, pideAprobacion: false };
    if (marcada) {
      const { pideAprobacion } = (await this.dependencias.conceptos.existente(actual)).instantanea();
      return { conceptoId: actual, pideIntereses: false, pideAprobacion };
    }
    const modulosActivos = await this.dependencias.modulosDeOrigen.activos(operador);
    const esTarjeta = await cuentaEsTarjeta(this.dependencias.consultas, cuentaBancariaId);
    const elegido = await this.dependencias.conceptos.elegido(solicitud.conceptoId, solicitud.tipo, {
      actual,
      modulosActivos,
      esTarjeta,
    });
    const { pideDatosDeIntereses, pideAprobacion } = elegido.instantanea();
    return { conceptoId: elegido.id.valor, pideIntereses: pideDatosDeIntereses, pideAprobacion };
  }
}
