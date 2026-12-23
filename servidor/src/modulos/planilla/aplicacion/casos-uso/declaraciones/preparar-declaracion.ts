import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirAlgoQueDeclarar,
  exigirMesDeDeclaracion,
  mesCerrado,
  exigirMesYaEmpezado,
} from '../../../dominio/declaraciones/reglas-de-declaracion.js';
import { DeclaracionYaExiste } from '../../../dominio/declaraciones/errores-de-declaracion.js';
import {
  proyectarVistaPrevia,
  type DeclaracionDto,
  type VistaPreviaDeDeclaracionDto,
} from '../../dto/declaracion.dto.js';
import type { ResumenDelMes } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { exigirMontosParaPagar } from '../pagos/dependencias-de-pagos.js';
import { RECURSO_DE_DECLARACIONES, type DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { exigirAlcanceDeDeclaracion } from './alcance-de-declaraciones.js';
import { fichaDeLaDeclaracion } from './ficha-de-la-declaracion.js';

/**
 * Prepara la declaración del IGSS de un mes: suma, sin limitar por alcance, los recibos que cotizan de las planillas
 * aprobadas con ese `mes_de_seguridad_social` (base, cuota laboral, patronal, IRTRA e INTECAP, personas, altas y bajas) y
 * la deja `preparada`, con los avisos de revisión. Las cifras salen siempre del servidor. Un mes tiene una sola
 * declaración que no esté anulada. Audita `crear` en la misma transacción. El IGSS recibe el mes calendario vencido
 * (Acuerdo 1421, art. 9): con el mes en curso solo devuelve una **vista previa** de las cifras, sin crear nada ni
 * bloquear el mes.
 */
export class PrepararDeclaracion {
  constructor(private readonly dependencias: DependenciasDeDeclaraciones) {}

  /** @throws MontosSinPermiso, MesDeDeclaracionInvalido, MesDeDeclaracionFuturo, DeclaracionYaExiste, DeclaracionSinRecibos */
  ejecutar(
    operador: Operador,
    datos: { mes: string; vista: VistaDeMontos },
  ): Promise<DeclaracionDto | VistaPreviaDeDeclaracionDto> {
    exigirMontosParaPagar(datos.vista);
    const mes = exigirMesDeDeclaracion(datos.mes);
    const { unidadDeTrabajo, reloj, declaraciones, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirAlcanceDeDeclaracion(this.dependencias, operador);
      const hoy = await reloj.hoy(operador);
      exigirMesYaEmpezado(mes, hoy);
      if (mesCerrado(mes, hoy) && (await declaraciones.delMes(mes))) throw new DeclaracionYaExiste();
      const resumen = await consultas.resumenDelMes(mes);
      exigirAlgoQueDeclarar(resumen);
      if (!mesCerrado(mes, hoy)) return proyectarVistaPrevia(mes, { vista: datos.vista, resumen });
      return this.prepararDeVerdad({ operador, mes, resumen, vista: datos.vista });
    });
  }

  private async prepararDeVerdad(datos: {
    operador: Operador;
    mes: string;
    resumen: ResumenDelMes;
    vista: VistaDeMontos;
  }): Promise<DeclaracionDto> {
    const { mes, resumen, vista } = datos;
    const id = await this.dependencias.declaraciones.agregar({ mes, resumen });
    const preparada = (await this.dependencias.declaraciones.buscar(id))!;
    const ficha = await fichaDeLaDeclaracion(this.dependencias, preparada, { vista });
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_DECLARACIONES,
      registroId: id,
      accion: 'crear',
      anterior: ficha,
    });
    return ficha;
  }
}
