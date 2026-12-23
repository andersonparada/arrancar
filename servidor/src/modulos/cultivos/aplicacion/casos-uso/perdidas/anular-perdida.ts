import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { PerdidaAnulada } from '../../../dominio/eventos-de-cosechas.js';
import type { Perdida } from '../../../dominio/perdida.js';
import type { PerdidaDto, VistaDePerdidas } from '../../dto/perdida.dto.js';
import { datosDeEventoDePerdida, filaDePerdida } from './datos-de-perdida-para-otros.js';
import { cicloAbiertoParaPerder, type DependenciasDePerdidas } from './dependencias-de-perdidas.js';
import { perdidaParaVer } from './recortar-perdida.js';

export class AnularPerdida {
  constructor(private readonly dependencias: DependenciasDePerdidas) {}

  /**
   * Anula la pérdida: el costo vuelve al ciclo con la fila contraria del auxiliar (no borra nada), se anuncia la
   * anulación y la auditoría guarda la pérdida como estaba, con su monto aunque quien anula no vea costos.
   * @throws RecursoNoEncontrado si la pérdida no existe o el operador no la ve.
   * @throws PerdidaDeCicloCerrado si el ciclo está cerrado o anulado.
   * @throws PerdidaYaAnulada si ya estaba anulada.
   * @throws PerdidaInvalida si falta el motivo.
   */
  ejecutar(
    operador: Operador,
    entrada: { perdidaId: string; motivo: string; vista: VistaDePerdidas },
  ): Promise<PerdidaDto> {
    const { unidadDeTrabajo, repositorio, ciclos, consultas, reloj } = this.dependencias;
    const { perdidaId, motivo, vista } = entrada;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const perdida = await repositorio.buscarBloqueando(Identificador.desde(perdidaId));
      if (!perdida) throw new RecursoNoEncontrado('La pérdida');
      const ciclo = await cicloAbiertoParaPerder(ciclos, perdida.instantanea().cicloId);
      const { acta } = perdida.instantanea();
      const anterior = { ...(await consultas.obtener(perdidaId)), ...acta };
      const fecha = await reloj.hoy(operador);
      perdida.anular({ fecha, motivo });
      await repositorio.guardarAnulacion(perdida);
      await this.revertirCosto(operador, { ciclo, perdida, fecha });
      await this.dependencias.auditoria.registrar({
        ...{ recurso: 'cultivos.perdidas', registroId: perdidaId, accion: 'anular', anterior },
        motivo: motivo.trim(),
      });
      return perdidaParaVer(await consultas.obtener(perdidaId), vista);
    });
  }

  /** La fila contraria del auxiliar (el costo vuelve al ciclo) y el aviso a los demás módulos. */
  private async revertirCosto(
    operador: Operador,
    entrada: { ciclo: Ciclo; perdida: Perdida; fecha: string },
  ): Promise<void> {
    const { ciclo, perdida, fecha } = entrada;
    const { montoCentavos } = perdida.instantanea();
    await this.dependencias.auxiliar.agregar(filaDePerdida(perdida, { fecha, montoCentavos, esReversa: true }));
    const datos = datosDeEventoDePerdida({ empresaId: operador.empresaId, ciclo, perdida, fecha });
    await this.dependencias.publicadorDeEventos.publicar([new PerdidaAnulada(datos)]);
  }
}
