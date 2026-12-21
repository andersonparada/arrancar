import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AbonoInvalido, AbonoYaAnulado } from '../../../dominio/abonos/errores-de-abono.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { aAbonoDto } from '../../dto/abono.dto.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import {
  descuentoBloqueado,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
} from '../descuentos/dependencias-de-descuentos.js';
import type { DependenciasDeAbonos } from './dependencias-de-abonos.js';

type Datos = { descuentoId: string; abonoId: string; motivo: string; vista: VistaDeDescuentos };

export class AnularAbono {
  constructor(private readonly dependencias: DependenciasDeAbonos) {}

  /**
   * Anula un abono vigente, con su motivo: el saldo del descuento vuelve a subir. Si ese abono había terminado el
   * descuento, lo reabre en la misma transacción. Queda en la auditoría como `anular` (y `reabrir` si lo reabre), con el
   * abono como estaba. Como el descuento cambia, una planilla calculada debe volver a calcularse.
   * @throws AbonoInvalido si falta el motivo; MontosSinPermiso, RecursoNoEncontrado, AbonoYaAnulado y PeriodoContableCerrado.
   */
  ejecutar(operador: Operador, datos: Datos) {
    exigirPermisosDeEscritura(datos.vista, false);
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new AbonoInvalido('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.anular(operador, { ...datos, motivo }));
  }

  private async anular(operador: Operador, datos: Datos) {
    const { descuentos, consultas, abonos, auditoria } = this.dependencias;
    const { descuentoId, abonoId, motivo } = datos;
    const descuento = await descuentoBloqueado(descuentos, descuentoId);
    const abono = await abonos.bloquear(abonoId);
    if (abono === null || abono.descuentoId !== descuentoId) throw new RecursoNoEncontrado('El abono');
    if (abono.estado === 'anulado') throw new AbonoYaAnulado();
    const antes = await consultas.obtener(descuentoId);
    const fecha = await fechaDeOperacion(this.dependencias, operador, null);
    await abonos.anular(abonoId, { fecha, motivo });
    const reabre = abono.terminoElDescuento && descuento.instantanea().estado === 'terminado';
    if (reabre) descuento.reabrir();
    await descuentos.guardar(descuento);
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: descuentoId };
    await auditoria.registrar({
      ...entrada,
      accion: 'anular',
      anterior: { abono: aAbonoDto(abono), saldo: antes.saldo },
      motivo,
    });
    if (reabre) await auditoria.registrar({ ...entrada, accion: 'reabrir', anterior: antes, motivo });
    return aAbonoDto({ ...abono, estado: 'anulado', fechaDeAnulacion: fecha, motivoDeAnulacion: motivo });
  }
}
