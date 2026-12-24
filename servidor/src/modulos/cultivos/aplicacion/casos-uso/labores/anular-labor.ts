import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { laborDelDiaNoSeAnula } from '../../../dominio/errores-de-labores-del-dia.js';
import type { Labor } from '../../../dominio/labor.js';
import type { LaborDto, VistaDeCostos } from '../../dto/labor.dto.js';
import {
  cicloAbiertoParaLabores,
  datosDeEventoDeJornales,
  publicarAnulacion,
  type DependenciasDeLabores,
} from './dependencias-de-labores.js';
import { laborParaVer } from './recortar-labor.js';

export class AnularLabor {
  constructor(private readonly dependencias: DependenciasDeLabores) {}

  /**
   * Anula la labor: agrega al auxiliar la fila contraria (no borra nada), anuncia la anulación y deja en la auditoría
   * la labor como estaba, con sus montos aunque quien anula no vea costos.
   * @throws RecursoNoEncontrado si la labor no existe o el operador no la ve.
   * @throws LaborDeCicloCerrado si el ciclo está cerrado o anulado.
   * @throws LaborYaAnulada si ya estaba anulada.
   * @throws LaborInvalida si falta el motivo.
   * @throws LaborDelDiaRechazada si se anotó en «El día de la cuadrilla».
   */
  ejecutar(
    operador: Operador,
    entrada: { laborId: string; motivo: string; vista: Pick<VistaDeCostos, 'verCostos' | 'verDpi'> },
  ): Promise<LaborDto> {
    const { unidadDeTrabajo, repositorio, ciclos, consultas, reloj, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const labor = await repositorio.buscarBloqueando(Identificador.desde(entrada.laborId));
      if (!labor) throw new RecursoNoEncontrado('La labor');
      if (labor.esDelDiaDeCuadrilla) throw laborDelDiaNoSeAnula();
      const ciclo = await cicloAbiertoParaLabores(ciclos, labor.instantanea().cicloId);
      const anterior = await consultas.obtener(entrada.laborId);
      const hoy = await reloj.hoy(operador);
      labor.anular({ fecha: hoy, motivo: entrada.motivo });
      await repositorio.guardarAnulacion(labor);
      await this.revertirCosto(operador, { ciclo, labor, fecha: hoy });
      await auditoria.registrar({
        recurso: 'cultivos.labores',
        registroId: entrada.laborId,
        accion: 'anular',
        anterior,
        motivo: entrada.motivo.trim(),
      });
      return laborParaVer(await consultas.obtener(entrada.laborId), entrada.vista);
    });
  }

  /** La fila contraria del auxiliar y el aviso a los demás módulos. */
  private async revertirCosto(
    operador: Operador,
    { ciclo, labor, fecha }: { ciclo: Ciclo; labor: Labor; fecha: string },
  ): Promise<void> {
    if (labor.totalCentavos === 0) return;
    const { id, empresaId, cicloId, localidadId, rubroId, parcelaId } = labor.instantanea();
    await this.dependencias.auxiliar.agregar({
      empresaId: empresaId.valor,
      cicloId,
      localidadId,
      fecha,
      rubroId,
      parcelaId,
      origen: 'jornales',
      origenId: id.valor,
      montoCentavos: -labor.totalCentavos,
      esReversa: true,
    });
    const inicio = await this.dependencias.fechaDeInicio.obtener(operador);
    await publicarAnulacion(this.dependencias, {
      ...datosDeEventoDeJornales({ empresaId: operador.empresaId, ciclo, labor, fecha }),
      anteriorAlInicio: inicio !== null && labor.instantanea().fecha < inicio,
    });
  }
}
