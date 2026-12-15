import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import {
  descuentoExistente,
  exigirPermisosDeCierre,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

export class TerminarDescuento {
  constructor(private readonly dependencias: DependenciasDeDescuentos) {}

  /**
   * Deja de descontar un descuento vigente sin borrar lo ya descontado (se pagó por otro medio, el juzgado levantó el
   * embargo…). Queda en la auditoría como `cerrar` con su motivo.
   * @throws DescuentoInvalido si falta el motivo; MontosSinPermiso; DescuentoNoVigente o RecursoNoEncontrado (también si
   *   es un embargo y no ve embargos).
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
      exigirPermisosDeCierre(datos.vista, antes, false);
      descuento.terminar(motivo);
      await descuentos.guardar(descuento);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: datos.descuentoId,
        accion: 'cerrar',
        anterior: antes,
        motivo,
      });
      return proyectarDescuento(await consultas.obtener(datos.descuentoId), datos.vista);
    });
  }
}
