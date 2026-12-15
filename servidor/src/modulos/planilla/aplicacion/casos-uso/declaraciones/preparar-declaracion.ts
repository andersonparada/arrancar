import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirAlgoQueDeclarar,
  exigirMesDeDeclaracion,
  exigirMesYaEmpezado,
} from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { DeclaracionYaExiste } from '../../../dominio/declaraciones/errores-de-declaracion.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { exigirMontosParaPagar } from '../pagos/dependencias-de-pagos.js';
import { RECURSO_DE_DECLARACIONES, type DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { fichaDeLaDeclaracion } from './ficha-de-la-declaracion.js';

/**
 * Prepara la declaración del IGSS de un mes: suma, sin limitar por alcance, los recibos que cotizan de las planillas
 * aprobadas con ese `mes_de_seguridad_social` (base, cuota laboral, patronal, IRTRA e INTECAP, personas, altas y bajas) y
 * la deja `preparada`, con los avisos de revisión. Las cifras salen siempre del servidor. Un mes tiene una sola
 * declaración que no esté anulada. Audita `crear` en la misma transacción.
 */
export class PrepararDeclaracion {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /** @throws MontosSinPermiso, MesDeDeclaracionInvalido, MesDeDeclaracionFuturo, DeclaracionYaExiste, DeclaracionSinRecibos */
  ejecutar(operador: Operador, datos: { mes: string; vista: VistaDeMontos }): Promise<DeclaracionDto> {
    exigirMontosParaPagar(datos.vista);
    const mes = exigirMesDeDeclaracion(datos.mes);
    const { unidadDeTrabajo, reloj, declaraciones, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirMesYaEmpezado(mes, await reloj.hoy(operador));
      if (await declaraciones.delMes(mes)) throw new DeclaracionYaExiste();
      const resumen = await consultas.resumenDelMes(mes);
      exigirAlgoQueDeclarar(resumen);
      const id = await declaraciones.agregar({ mes, resumen });
      const preparada = (await declaraciones.buscar(id))!;
      const ficha = await fichaDeLaDeclaracion(this.dependencias, preparada, { vista: datos.vista });
      await auditoria.registrar({
        recurso: RECURSO_DE_DECLARACIONES,
        registroId: id,
        accion: 'crear',
        anterior: ficha,
      });
      return ficha;
    });
  }
}
