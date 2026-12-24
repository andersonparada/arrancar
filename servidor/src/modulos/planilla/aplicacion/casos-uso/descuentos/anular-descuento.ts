import type { RepositorioDeEntregas } from '../../puertos/puertos-de-entregas.js';
import { exigirSinAsignar } from './errores-de-anticipos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import { RecursoEnUso } from '../../../../core/compartido/aplicacion/errores.js';
import { DescuentoConAplicaciones, DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { ReintegroPorPagarPendiente } from '../../../dominio/errores-de-reintegro-pendiente.js';
import {
  AnticipoConAbonos,
  AnticipoConCondonacion,
  AnticipoConReintegros,
} from '../../../dominio/errores-de-entrega.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { registrarCondonacion, type DependenciasDeCondonacion } from './registrar-condonacion.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import { exigirPeriodoAbierto } from '../pagos/dependencias-de-pagos.js';
import { anteriorConSaldoCondonado, anularCondona, exigirCondonacionPermitida } from './condonacion.js';
import {
  anteriorPorError,
  esPorErrorDeRegistro,
  exigirSinNadaDescontado,
  revisarAnulacionPorError,
  type CausaDeAnulacion,
} from './anulacion-por-error.js';
import {
  exigirSinRespuestaDeLaCaja,
  preguntaPorLaCaja,
  reversarAnticipoPorError,
  type DependenciasDeAnticipoPorError,
  type RespuestaDeLaCaja,
} from './anticipo-por-error.js';
import { avisosDelAnticipoCargado } from './correccion-del-anticipo.js';
import { dejarRastroDelConflicto } from './rastro-del-conflicto.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import { informarAnulacionDeDeuda, type DependenciasDeDeudaPorDanos } from './deuda-por-danos.js';
import { AnticipoSinReversaEnBancos } from './errores-de-anticipos.js';
import { publicarAnticipoAnulado } from './eventos-de-anticipos.js';
import { hayReintegroPorPagar } from './reintegro-pendiente.js';
import {
  descuentoBloqueado,
  exigirPermisosDeCierre,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/** Lo que anular necesita además de lo común: Bancos, los períodos y el registro de la condonación. */
export type DependenciasDeAnulacion = DependenciasDeDescuentos &
  DependenciasDeCondonacion &
  DependenciasDeDeudaPorDanos & {
    bancos: Pick<OrdenesABancos, 'anularMovimiento' | 'cuentaDelMovimiento' | 'estaActivo'>;
    periodos: PeriodosContables;
    politicas: PoliticasDeAnticipos;
    entregarAnticipo: DependenciasDeAnticipoPorError['entregarAnticipo'];
    entregas: RepositorioDeEntregas;
    inicioContable: DependenciasDeAnticipoPorError['inicioContable'];
  };

type Datos = RespuestaDeLaCaja & {
  descuentoId: string;
  motivo: string;
  vista: VistaDeDescuentos;
  causa?: CausaDeAnulacion | undefined;
};

interface Rastro {
  antes: DescuentoDto;
  motivo: string;
  condona: boolean;
  porError: boolean;
  /** Lo que volvió a la caja en libros porque el anticipo correcto fue menor. */
  diferencia: number;
}

/**
 * Un anticipo pagado por Bancos se reversa entero: no puede tener abonos, reintegros ni condonaciones, o el saldo del
 * trabajador no quedaría en cero.
 */
async function exigirEntregaReversible(
  condonaciones: Pick<DependenciasDeAnulacion['condonaciones'], 'hayDe'>,
  antes: DescuentoDto,
): Promise<void> {
  if (antes.clase !== 'anticipo' || antes.movimientoId === null) return;
  if (aCentavos(antes.abonado ?? '0') > 0) throw new AnticipoConAbonos();
  if (aCentavos(antes.reintegrado ?? '0') > 0) throw new AnticipoConReintegros();
  if (await condonaciones.hayDe(antes.id)) throw new AnticipoConCondonacion();
}

/** La deuda anulada por error solo lleva la marca; la del anticipo ya trae lo que pasó con el dinero. */
function marcarSiNoLoEsta(descuento: DescuentoProgramado): void {
  if (descuento.instantanea().porError) return;
  descuento.marcarErrorDeRegistro({ dineroDeLaCaja: null, corregidoEnDescuentoId: null });
}

export class AnularDescuento {
  constructor(private readonly dependencias: DependenciasDeAnulacion) {}

  /**
   * Anula un descuento que ninguna planilla aprobada aplicó, con su motivo. El control depende del efecto económico (§31.4):
   * un anticipo por pagar se anula con solo `planilla.descuentos.anular`; uno pagado por Bancos ordena anular su
   * movimiento y, si Bancos no puede (conciliado, sin aprobación…), no se anula; uno entregado sin Bancos o una deuda con
   * el patrono con saldo equivale a condonar: aplica las reglas de `TerminarDescuento` (permiso `planilla.anticipos.condonar`,
   * separación de funciones, entrada `cerrar` con el saldo condonado y registro de la condonación). En una deuda con el
   * patrono se elige si se registró por error (no condona, no crea novedades; una deuda por daños publica
   * `planilla.deuda_anulada` para reversar sus partidas) o si se le perdona. Solo la reversión en Bancos publica
   * `planilla.anticipo_anulado`; queda en la auditoría como `anular`, con el descuento como estaba.
   * @throws DescuentoInvalido si falta el motivo; CausaDeAnulacionObligatoria, RegistroPorErrorConMovimientos,
   *   MontosSinPermiso, AnticiposSinPermiso, CondonarSinPermiso,
   *   QuienRegistroOPagoNoCondona, AnticipoSinReversaEnBancos, DescuentoConAplicaciones, AnticipoConAbonos,
   *   AnticipoConReintegros, AnticipoConCondonacion, DescuentoYaAnulado,
   *   DescuentoYaTerminado (un descuento terminado no se anula), DatosDeLaCajaNoAplican, AnticipoCorrectoInvalido,
   *   PeriodoContableCerrado y RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, datos: Datos) {
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new DescuentoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, { ...datos, motivo }));
  }

  private async anular(operador: Operador, datos: Datos) {
    const { descuentos, consultas } = this.dependencias;
    const { descuentoId, motivo, vista } = datos;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const antes = await consultas.obtener(descuentoId);
    await exigirSinAsignar(this.dependencias.entregas, descuentoId);
    exigirPermisosDeCierre(vista, antes, true);
    await this.marcarAnulado(operador, { datos, antes, descuento });
    const porError = esPorErrorDeRegistro(antes, datos.causa);
    const advertencias = porError
      ? await revisarAnulacionPorError(this.dependencias, { operador, antes, vista })
      : await this.revisarCondonacion(operador, { antes, vista });
    const condona = !porError && advertencias.length > 0;
    const entrega = await this.deshacerElPago(operador, { datos, antes, descuento, porError });
    advertencias.push(...entrega.advertencias);
    if (entrega.fecha) descuento.fecharAnulacion(entrega.fecha);
    const conflicto = { operador, descuentoId, motivo, advertencias };
    await dejarRastroDelConflicto(this.dependencias.auditoria, conflicto);
    if (condona) await registrarCondonacion(this.dependencias, { operador, antes, motivo, origen: 'anular' });
    await descuentos.guardar(descuento);
    if (porError) await informarAnulacionDeDeuda(this.dependencias, { operador, descuento: antes });
    await this.dejarRastro({ antes, motivo, condona, porError, diferencia: entrega.diferenciaEnCajaCentavos });
    return { ...proyectarDescuento(await consultas.obtener(descuentoId), vista), advertencias };
  }

  /** Anula la entidad si nada de lo ya movido lo impide. */
  private async marcarAnulado(
    operador: Operador,
    { datos, antes, descuento }: { datos: Datos; antes: DescuentoDto; descuento: DescuentoProgramado },
  ): Promise<void> {
    const { consultas, condonaciones, reloj } = this.dependencias;
    descuento.anular(datos.motivo, { fecha: await reloj.hoy(operador), usuarioId: operador.usuarioId });
    exigirSinNadaDescontado(antes, datos.causa);
    if (await consultas.tieneAplicaciones(antes.id)) throw new DescuentoConAplicaciones(antes.clase);
    if (hayReintegroPorPagar(antes)) throw new ReintegroPorPagarPendiente();
    await exigirEntregaReversible(condonaciones, antes);
  }

  /** Lo entregado se deshace según cómo salió; un anticipo mal registrado además responde por la caja. */
  private async deshacerElPago(
    operador: Operador,
    pago: { datos: Datos; antes: DescuentoDto; descuento: DescuentoProgramado; porError: boolean },
  ) {
    const { datos, antes, descuento, porError } = pago;
    if (porError && preguntaPorLaCaja(antes)) {
      return this.reversarLaEntrega(operador, { datos, antes, descuento });
    }
    exigirSinRespuestaDeLaCaja(datos);
    const fecha = await this.anularElPago(operador, { antes, motivo: datos.motivo });
    if (porError) marcarSiNoLoEsta(descuento);
    const advertencias = porError ? avisosDelAnticipoCargado(antes) : [];
    return { advertencias, diferenciaEnCajaCentavos: 0, fecha };
  }

  private async reversarLaEntrega(
    operador: Operador,
    { datos, antes, descuento }: { datos: Datos; antes: DescuentoDto; descuento: DescuentoProgramado },
  ) {
    const pedido = { operador, antes, vista: datos.vista, respuesta: datos };
    const { marca, ...entrega } = await reversarAnticipoPorError(this.dependencias, pedido);
    descuento.marcarErrorDeRegistro(marca);
    return { ...entrega, fecha: undefined };
  }

  /** `cerrar` con el saldo condonado si condona, y `anular` con el descuento como estaba (y la marca de error). */
  private async dejarRastro(datos: Rastro) {
    const { antes, motivo, condona, porError, diferencia } = datos;
    const { auditoria } = this.dependencias;
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: antes.id, motivo };
    if (condona) {
      await auditoria.registrar({ ...entrada, accion: 'cerrar', anterior: anteriorConSaldoCondonado(antes) });
    }
    const enCaja = diferencia > 0 ? { diferenciaEnCajaCentavos: diferencia } : {};
    const anterior = porError ? { ...anteriorPorError(antes), ...enCaja } : antes;
    await auditoria.registrar({ ...entrada, accion: 'anular', anterior });
  }

  /** Anular lo que ya se entregó es condonar: pide el permiso y la separación de funciones. */
  private async revisarCondonacion(operador: Operador, datos: { antes: DescuentoDto; vista: VistaDeDescuentos }) {
    const { antes, vista } = datos;
    if (!anularCondona(antes)) return [];
    const separacion = () => this.dependencias.politicas.separacionDeFunciones(operador);
    const { politicas } = this.dependencias;
    const tratamiento = (porDanos: boolean) => politicas.tratamientoDeCondonacion(operador, porDanos);
    const pedido = { descuento: antes, vista, usuarioId: operador.usuarioId, separacion, tratamiento };
    return exigirCondonacionPermitida(pedido);
  }

  /**
   * Un anticipo pagado exige el período abierto; si salió de Bancos, anula su movimiento y se informa como reversión. Lo
   * entregado sin Bancos no tiene qué revertir: es una condonación.
   */
  private async anularElPago(operador: Operador, datos: { antes: DescuentoDto; motivo: string }) {
    const { antes, motivo } = datos;
    if (antes.formaDePago === null) return undefined;
    const { reloj, periodos } = this.dependencias;
    const fecha = await reloj.hoy(operador);
    await exigirPeriodoAbierto(periodos, operador, fecha);
    if (antes.movimientoId === null) return undefined;
    const orden = { documentoId: antes.id, movimientoId: antes.movimientoId, motivo, fecha };
    const inverso = await this.anularEnBancos(operador, orden);
    const anulacion = {
      fechaDeAnulacion: inverso.fechaDelInverso ?? fecha,
      anulacionEnBancos: inverso.forma,
      tipo: 'reversion' as const,
      saldoCondonadoCentavos: 0,
    };
    await publicarAnticipoAnulado(this.dependencias, { operador, antes, anulacion });
    return anulacion.fechaDeAnulacion;
  }

  /** Si Bancos rechaza revertir (movimiento conciliado, aprobación pendiente…), el anticipo no se anula. */
  private async anularEnBancos(operador: Operador, orden: Parameters<OrdenesABancos['anularMovimiento']>[1]) {
    try {
      return await this.dependencias.bancos.anularMovimiento(operador, orden);
    } catch (error) {
      if (error instanceof ReglaDeNegocioInfringida || error instanceof RecursoEnUso) {
        throw new AnticipoSinReversaEnBancos(error.message);
      }
      throw error;
    }
  }
}
