import { cuentaEsTarjeta } from '../../cuenta-de-tarjeta.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CuentaBancariaInactiva } from '../../../dominio/errores.js';
import { CuentasPorPagarInactivo, NotaNoMarcable } from '../../../dominio/errores-de-origen.js';
import { CLAVE_DE_PAGO_A_PROVEEDORES } from '../../../dominio/asignacion-de-concepto.js';
import { MODULO_CUENTAS_POR_PAGAR } from '../../../dominio/conceptos-reservados.js';
import { exigirInteresesCoherentes } from '../../../dominio/intereses.js';
import { exigirParteAdmitida } from '../../../dominio/partes-en-tarjeta.js';
import { Movimiento } from '../../../dominio/movimiento.js';
import { numerarSiCorresponde } from '../../numeracion-de-comprobantes.js';
import type { AvisoDeBancos } from '../../../../core/contratos/bancos.contratos.js';
import { TIPO_TARJETA } from '../../../dominio/datos-de-tarjeta.js';
import { InteresesNoAplicanATarjeta } from '../../../dominio/errores-de-tarjeta.js';
import { AvisoDeLimiteDeTarjeta } from '../../aviso-de-limite-de-tarjeta.js';
import type { MovimientoRegistradoDto, SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import type { RepartoResuelto } from '../../desglose-de-movimientos.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

/** Registra una nota de crédito o de débito (o el saldo inicial) en una cuenta activa. */
export class CrearMovimiento {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * @throws CuentaBancariaInactiva si la cuenta está inactiva.
   * @throws MonedaDeLaCuentaDistinta, TipoDeCambioNoDisponible o TipoAnteriorSinConfirmar si la moneda de la cuenta no cuadra.
   * @throws ConceptoObligatorio, ConceptoDeSistemaNoSeElige, ConceptoInactivo o ConceptoIncompatible si el concepto no sirve.
   * @throws DatosDeInteresesObligatorios, DatosDeInteresesNoAplican o InteresesNoCuadran si los intereses no van con el concepto.
   * @throws RequiereAprobacion si es una nota de débito que pide aprobación (`bancos.aprobaciones.*`): se envía como solicitud.
   * @throws ParteNoAdmitidaEnTarjeta si es el saldo global de una tarjeta de crédito.
   * @throws SaldoInicialRepetido, SaldoInicialNoEsElPrimero, MovimientoAntesDelSaldoInicial o SaldoInsuficiente.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeMovimiento): Promise<MovimientoRegistradoDto> {
    const { unidadDeTrabajo, repositorio, consultas, reglas, correlativos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { movimiento, reparto, avisosDeMoneda, ...delConcepto } = await this.nuevoMovimiento(operador, solicitud);
      const avisos = [...avisosDeMoneda, ...(await this.revisarLaCuenta(operador, solicitud, delConcepto))];
      await this.exigirCuotasPosibles(solicitud);
      await consultas.exigirReferencias(solicitud);
      await this.exigirTercero(solicitud);
      if (!(await consultas.cuentaEstaActiva(solicitud.cuentaBancariaId))) throw new CuentaBancariaInactiva();
      await reglas.revisar(operador, {
        cuentaBancariaId: solicitud.cuentaBancariaId,
        queda: solicitud,
        fechas: [solicitud.fecha],
        diferencia: movimiento.efectoEnCentavos,
      });
      await numerarSiCorresponde(correlativos, movimiento);
      await repositorio.agregar(movimiento);
      if (reparto) await this.guardarElReparto(operador, movimiento, reparto);
      await this.guardarLasCuotas(operador, movimiento, solicitud.cuotas);
      const registrado = await consultas.obtener(movimiento.id.valor);
      await this.dependencias.eventos.registrado(operador, registrado);
      return avisos.length > 0 ? { ...registrado, avisos } : registrado;
    });
  }

  /** Lo ya aprobado se eligió al pedirlo: si después se inactivó, se registra igual. */
  private async exigirTercero(solicitud: SolicitudDeMovimiento): Promise<void> {
    const elegido = terceroDe(solicitud);
    await this.dependencias.terceros.exigirElegible(elegido, solicitud.desdeSolicitud ? elegido : null);
  }

  /**
   * Una tarjeta de crédito no pide aprobación, no lleva intereses con ISR retenido y avisa (sin bloquear) si el cargo
   * pasa su límite; las demás cuentas pasan por la aprobación.
   */
  private async revisarLaCuenta(
    operador: Operador,
    solicitud: SolicitudDeMovimiento,
    { pideAprobacion, pideIntereses }: { pideAprobacion: boolean; pideIntereses: boolean },
  ): Promise<AvisoDeBancos[]> {
    const { consultas } = this.dependencias;
    const { tipo } = await consultas.perfilDe(solicitud.cuentaBancariaId);
    if (tipo !== TIPO_TARJETA) {
      await this.exigirSinAprobacion(operador, solicitud, pideAprobacion);
      return [];
    }
    if (solicitud.saldoInicial) exigirParteAdmitida('saldo_global', true);
    if (pideIntereses) throw new InteresesNoAplicanATarjeta();
    if (solicitud.tipo !== 'debito' || solicitud.saldoInicial) return [];
    const { cuentaBancariaId, fecha, monto } = solicitud;
    return new AvisoDeLimiteDeTarjeta(consultas).avisos({ cuentaBancariaId, fecha, monto });
  }

  /** Solo las notas de débito de un usuario piden aprobación: no el saldo inicial, ni lo de otro módulo, ni lo ya aprobado. */
  private async exigirSinAprobacion(
    operador: Operador,
    solicitud: SolicitudDeMovimiento,
    pideElConcepto: boolean,
  ): Promise<void> {
    const { tipo, saldoInicial, origen, desdeSolicitud, fecha, monto, beneficiario, cuentaBancariaId } = solicitud;
    if (tipo !== 'debito' || saldoInicial || origen || desdeSolicitud) return;
    await this.dependencias.aprobaciones.exigirQueNoPida(operador, {
      tipo: 'nota_de_debito',
      pideElConcepto,
      cuentaDestinoId: null,
      cuentaBancariaId,
      fecha,
      monto,
      beneficiario,
    });
  }

  private async exigirCuotasPosibles(solicitud: SolicitudDeMovimiento): Promise<void> {
    const { tipo, saldoInicial, origen } = solicitud;
    const cuentaEsTarjeta =
      (await this.dependencias.consultas.perfilDe(solicitud.cuentaBancariaId)).tipo === TIPO_TARJETA;
    this.dependencias.cuotas.exigirQueSeAdmitan(solicitud.cuotas, {
      ...{ cuentaEsTarjeta, tipo, saldoInicial, deOtroModulo: origen !== undefined },
    });
  }

  private guardarLasCuotas(operador: Operador, movimiento: Movimiento, cantidad: number | null | undefined) {
    const { id, monto } = movimiento.instantanea();
    return this.dependencias.cuotas.registrar(operador, { movimientoId: id.valor, monto, cantidad });
  }

  private guardarElReparto(operador: Operador, movimiento: Movimiento, reparto: RepartoResuelto) {
    return this.dependencias.desglose.guardar(operador, {
      movimientoId: movimiento.id.valor,
      conceptoDelMovimientoId: movimiento.instantanea().conceptoId,
      reparto,
      montoEnQuetzales: movimiento.instantanea().montoEnQuetzales,
    });
  }

  /** El saldo inicial lleva su concepto de sistema; una nota, el que se eligió, el de la marca o el del reparto de otro módulo. */
  private async nuevoMovimiento(
    operador: Operador,
    solicitud: SolicitudDeMovimiento,
  ): Promise<{
    movimiento: Movimiento;
    reparto: RepartoResuelto | null;
    pideAprobacion: boolean;
    pideIntereses: boolean;
    avisosDeMoneda: AvisoDeBancos[];
  }> {
    const { conceptoId, pideIntereses, pideAprobacion, reparto } = await this.conceptoDe(operador, solicitud);
    exigirInteresesCoherentes(solicitud, pideIntereses);
    const { avisos: avisosDeMoneda, ...conversion } = await this.convertir(solicitud);
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const movimiento = Movimiento.crear(
      empresaId,
      { ...datosDeLaNota(solicitud), conceptoId, terceroId: terceroDe(solicitud) },
      { origen: solicitud.origen, conversion },
    );
    return { movimiento, reparto, pideAprobacion, pideIntereses, avisosDeMoneda };
  }

  private convertir(solicitud: SolicitudDeMovimiento) {
    const { cuentaBancariaId, fecha, monto, confirmarTipoAnterior, monedaEsperada, acordado } = solicitud;
    return this.dependencias.conversion.delMovimiento({
      cuentaBancariaId,
      fecha,
      monto,
      confirmarTipoAnterior,
      monedaEsperada,
      acordado,
    });
  }

  private async conceptoDe(operador: Operador, solicitud: SolicitudDeMovimiento) {
    const { conceptos, desglose } = this.dependencias;
    if (solicitud.origen) {
      const { tipo, monto } = solicitud;
      const reparto = await desglose.resolver(operador, { tipo, monto, lineas: solicitud.conceptos ?? [] });
      return { conceptoId: reparto.principalId, pideIntereses: false, pideAprobacion: false, reparto };
    }
    const concepto = solicitud.saldoInicial
      ? await conceptos.deSistema(operador, 'saldo_inicial')
      : await this.conceptoDeLaNota(operador, solicitud);
    const { pideDatosDeIntereses, pideAprobacion } = concepto.instantanea();
    return { conceptoId: concepto.id.valor, pideIntereses: pideDatosDeIntereses, pideAprobacion, reparto: null };
  }

  /** Una nota marcada lleva el concepto «Pago a proveedores» (la marca); las demás, el que eligió el usuario. */
  private async conceptoDeLaNota(operador: Operador, solicitud: SolicitudDeMovimiento) {
    const { conceptos, modulosDeOrigen, consultas } = this.dependencias;
    if (!solicitud.marcarParaCuentasPorPagar) {
      const modulosActivos = await modulosDeOrigen.activos(operador);
      const esTarjeta = await cuentaEsTarjeta(consultas, solicitud.cuentaBancariaId);
      return conceptos.elegido(solicitud.conceptoId, solicitud.tipo, { modulosActivos, esTarjeta });
    }
    if (solicitud.tipo !== 'debito') throw new NotaNoMarcable();
    if (!(await modulosDeOrigen.estaActivo(operador, MODULO_CUENTAS_POR_PAGAR))) throw new CuentasPorPagarInactivo();
    return conceptos.deSistema(operador, CLAVE_DE_PAGO_A_PROVEEDORES);
  }
}

/** La nota marcada para Cuentas por pagar no lleva tercero. */
const terceroDe = ({ marcarParaCuentasPorPagar, terceroId }: SolicitudDeMovimiento): string | null =>
  marcarParaCuentasPorPagar ? null : (terceroId ?? null);

/** Lo que el usuario escribió de la nota, sin lo que solo sirve a quien la pide (origen, reparto, moneda acordada). */
function datosDeLaNota(solicitud: SolicitudDeMovimiento) {
  const {
    origen: _origen,
    conceptos: _conceptos,
    marcarParaCuentasPorPagar: _marca,
    desdeSolicitud: _aprobada,
    confirmarTipoAnterior: _confirmacion,
    monedaEsperada: _monedaEsperada,
    acordado: _acordado,
    ...datos
  } = solicitud;
  return datos;
}
