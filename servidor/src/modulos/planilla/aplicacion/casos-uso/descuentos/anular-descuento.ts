import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import { RecursoEnUso } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AnticipoAnulado } from '../../../dominio/eventos-de-descuento.js';
import { DescuentoConAplicaciones, DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PoliticasDeAnticipos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import { exigirPeriodoAbierto } from '../pagos/dependencias-de-pagos.js';
import { anteriorConSaldoCondonado, anularCondona, exigirCondonacionPermitida, saldoCondonado } from './condonacion.js';
import { AnticipoSinReversaEnBancos } from './errores-de-anticipos.js';
import {
  descuentoBloqueado,
  exigirPermisosDeCierre,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

/** Lo que anular un anticipo pagado por Bancos necesita además de lo común. */
export interface DependenciasDeAnulacion extends DependenciasDeDescuentos {
  bancos: Pick<OrdenesABancos, 'anularMovimiento'>;
  reloj: Reloj;
  periodos: PeriodosContables;
  eventos: PublicadorEventos;
  politicas: PoliticasDeAnticipos;
}

export class AnularDescuento {
  constructor(private readonly dependencias: DependenciasDeAnulacion) {}

  /**
   * Anula un descuento que ninguna planilla aprobada aplicó, con su motivo. El control depende del efecto económico (§31.4):
   * un anticipo por pagar se anula con solo `planilla.descuentos.anular`; uno pagado por Bancos ordena anular su
   * movimiento y, si Bancos no puede (conciliado, sin aprobación…), no se anula; uno entregado sin Bancos o una deuda con
   * el patrono con saldo equivale a condonar: aplica las reglas de `TerminarDescuento` (permiso `planilla.anticipos.condonar`,
   * separación de funciones, entrada `cerrar` con el saldo condonado). Publica `planilla.anticipo_anulado` y queda en la
   * auditoría como `anular`, con el descuento como estaba.
   * @throws DescuentoInvalido si falta el motivo; MontosSinPermiso, AnticiposSinPermiso, CondonarSinPermiso,
   *   QuienRegistroOPagoNoCondona, AnticipoSinReversaEnBancos, DescuentoConAplicaciones, DescuentoYaAnulado,
   *   DescuentoYaTerminado (un descuento terminado no se anula), PeriodoContableCerrado y RecursoNoEncontrado.
   */
  ejecutar(operador: Operador, datos: { descuentoId: string; motivo: string; vista: VistaDeDescuentos }) {
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new DescuentoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, { ...datos, motivo }));
  }

  private async anular(operador: Operador, datos: { descuentoId: string; motivo: string; vista: VistaDeDescuentos }) {
    const { descuentos, consultas, auditoria, politicas } = this.dependencias;
    const { descuentoId, motivo, vista } = datos;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const antes = await consultas.obtener(descuentoId);
    exigirPermisosDeCierre(vista, antes, true);
    descuento.anular(motivo);
    if (await consultas.tieneAplicaciones(descuentoId)) throw new DescuentoConAplicaciones();
    const advertencias = anularCondona(antes)
      ? await exigirCondonacionPermitida({
          descuento: antes,
          vista,
          usuarioId: operador.usuarioId,
          separacion: () => politicas.separacionDeFunciones(operador),
        })
      : [];
    await this.anularElPago(operador, { antes, motivo });
    await descuentos.guardar(descuento);
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: descuentoId, motivo };
    if (advertencias.length > 0) {
      await auditoria.registrar({ ...entrada, accion: 'cerrar', anterior: anteriorConSaldoCondonado(antes) });
    }
    await auditoria.registrar({ ...entrada, accion: 'anular', anterior: antes });
    return { ...proyectarDescuento(await consultas.obtener(descuentoId), vista), advertencias };
  }

  /** Un anticipo pagado por Bancos anula su movimiento; el pagado en efectivo sin banco solo publica la anulación. */
  private async anularElPago(operador: Operador, datos: { antes: DescuentoDto; motivo: string }): Promise<void> {
    const { antes, motivo } = datos;
    if (antes.formaDePago === null) return;
    const { reloj, periodos } = this.dependencias;
    const fecha = await reloj.hoy(operador);
    await exigirPeriodoAbierto(periodos, operador, fecha);
    const orden = { documentoId: antes.id, movimientoId: antes.movimientoId ?? '', motivo, fecha };
    const inverso = antes.movimientoId === null ? null : await this.anularEnBancos(operador, orden);
    await this.publicar(operador, { antes, fecha, fechaContable: inverso?.fechaDelInverso ?? fecha });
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

  private async publicar(
    operador: Operador,
    datos: { antes: DescuentoDto; fecha: string; fechaContable: string },
  ): Promise<void> {
    const { antes, fecha, fechaContable } = datos;
    if (antes.formaDePago === null) return;
    await this.dependencias.eventos.publicar([
      new AnticipoAnulado({
        empresaId: operador.empresaId,
        descuentoId: antes.id,
        trabajadorId: antes.trabajadorId,
        fecha: antes.fechaDePago ?? fecha,
        forma: antes.formaDePago,
        movimientoId: antes.movimientoId,
        montoCentavos: aCentavos(antes.montoTotal ?? '0'),
        fechaDeAnulacion: fechaContable,
        tipo: antes.movimientoId === null ? 'condonacion' : 'reversion',
        saldoCondonadoCentavos: antes.movimientoId === null ? saldoCondonado(antes) : 0,
      }),
    ]);
  }
}
