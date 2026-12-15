import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { AnticipoAnulado } from '../../../dominio/eventos-de-descuento.js';
import { DescuentoConAplicaciones, DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import { exigirPeriodoAbierto } from '../pagos/dependencias-de-pagos.js';
import {
  descuentoExistente,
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
}

export class AnularDescuento {
  constructor(private readonly dependencias: DependenciasDeAnulacion) {}

  /**
   * Anula un descuento que ninguna planilla aprobada aplicó, con su motivo. Si es un anticipo pagado por Bancos, ordena
   * anular su movimiento (con la fecha del inverso si lo hubo) y publica `planilla.anticipo_anulado`. Queda en la
   * auditoría como `anular`, con el descuento como estaba.
   * @throws DescuentoInvalido si falta el motivo; MontosSinPermiso, AnticiposSinPermiso, DescuentoConAplicaciones, DescuentoYaAnulado, PeriodoContableCerrado,
   *   RecursoNoEncontrado y lo que rechace Bancos.
   */
  ejecutar(
    operador: Operador,
    datos: { descuentoId: string; motivo: string; vista: VistaDeDescuentos },
  ): Promise<DescuentoDto> {
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new DescuentoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    const { unidadDeTrabajo, descuentos, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = await descuentoExistente(descuentos, datos.descuentoId);
      const antes = await consultas.obtener(datos.descuentoId);
      exigirPermisosDeCierre(datos.vista, antes, true);
      if (await consultas.tieneAplicaciones(datos.descuentoId)) throw new DescuentoConAplicaciones();
      descuento.anular(motivo);
      await this.anularElPago(operador, { antes, motivo });
      await descuentos.guardar(descuento);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: datos.descuentoId,
        accion: 'anular',
        anterior: antes,
        motivo,
      });
      return proyectarDescuento(await consultas.obtener(datos.descuentoId), datos.vista);
    });
  }

  /** Un anticipo pagado por Bancos anula su movimiento; el pagado en efectivo sin banco solo publica la anulación. */
  private async anularElPago(operador: Operador, datos: { antes: DescuentoDto; motivo: string }): Promise<void> {
    const { antes, motivo } = datos;
    if (antes.formaDePago === null) return;
    const { bancos, reloj, periodos } = this.dependencias;
    const fecha = await reloj.hoy(operador);
    await exigirPeriodoAbierto(periodos, operador, fecha);
    const inverso =
      antes.movimientoId === null
        ? null
        : await bancos.anularMovimiento(operador, {
            documentoId: antes.id,
            movimientoId: antes.movimientoId,
            motivo,
            fecha,
          });
    await this.publicar(operador, { antes, fecha, fechaContable: inverso?.fechaDelInverso ?? fecha });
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
      }),
    ]);
  }
}
