import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { Reparto } from '../../../dominio/reparto.js';
import type { RepartoDto, VistaDeRepartos } from '../../dto/reparto.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { cicloAbiertoParaLabores } from '../labores/dependencias-de-labores.js';
import {
  datosDeEventoDeReparto,
  publicarAnulacionDeReparto,
  type DependenciasDeRepartos,
} from './dependencias-de-repartos.js';

export class AnularReparto {
  constructor(private readonly dependencias: DependenciasDeRepartos) {}

  /**
   * Anula el reparto: devuelve a la bolsa lo que repartió (agrega al auxiliar la fila contraria de cada ciclo, no borra
   * nada), anuncia la anulación y deja en la auditoría el reparto como estaba. La fecha de la anulación es hoy, o la del
   * reparto si fuera posterior.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si el reparto no existe o el operador no lo ve.
   * @throws LaborDeCicloCerrado si algún ciclo del reparto está cerrado o anulado.
   * @throws RepartoYaAnulado si ya estaba anulado.
   * @throws RepartoInvalido si falta el motivo.
   */
  ejecutar(
    operador: Operador,
    entrada: { repartoId: string; motivo: string; vista: VistaDeRepartos },
  ): Promise<RepartoDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      const reparto = await this.bloqueado(entrada.repartoId);
      const ciclos = await this.ciclosAbiertos(reparto);
      const anterior = await consultas.obtener(entrada.repartoId);
      const hoy = await reloj.hoy(operador);
      reparto.anular({ fecha: hoy > anterior.fecha ? hoy : anterior.fecha, motivo: entrada.motivo });
      await repositorio.guardarAnulacion(reparto);
      await this.revertir(operador, { reparto, ciclos });
      await auditoria.registrar({
        recurso: 'cultivos.repartos',
        registroId: entrada.repartoId,
        accion: 'anular',
        anterior,
        motivo: entrada.motivo.trim(),
      });
      return consultas.obtener(entrada.repartoId);
    });
  }

  /** El reparto con su fila y el candado de la bolsa de su localidad tomados. */
  private async bloqueado(repartoId: string): Promise<Reparto> {
    const reparto = await this.dependencias.repositorio.buscarBloqueando(Identificador.desde(repartoId));
    if (!reparto) throw new RecursoNoEncontrado('El reparto');
    await this.dependencias.bolsa.bloquear(reparto.instantanea().localidadId);
    return reparto;
  }

  /** Cada ciclo del reparto, abierto y bloqueado en orden de id. */
  private async ciclosAbiertos(reparto: Reparto): Promise<Ciclo[]> {
    const ids = reparto
      .instantanea()
      .lineas.map((linea) => linea.cicloId)
      .sort();
    const ciclos: Ciclo[] = [];
    for (const id of ids) ciclos.push(await cicloAbiertoParaLabores(this.dependencias.ciclos, id));
    return ciclos;
  }

  /** La fila contraria de cada línea en el auxiliar y el aviso a los demás módulos. */
  private async revertir(operador: Operador, entrada: { reparto: Reparto; ciclos: Ciclo[] }) {
    const { reparto, ciclos } = entrada;
    const { empresaId, localidadId, rubroId, lineas, anulacion } = reparto.instantanea();
    const fecha = anulacion?.fecha as string;
    for (const linea of lineas) {
      await this.dependencias.auxiliar.agregar({
        empresaId: empresaId.valor,
        cicloId: linea.cicloId,
        localidadId,
        fecha,
        rubroId,
        parcelaId: null,
        origen: 'reparto',
        origenId: linea.id.valor,
        montoCentavos: -linea.montoCentavos,
        esReversa: true,
      });
    }
    const datos = datosDeEventoDeReparto({ empresaId: operador.empresaId, reparto, ciclos });
    await publicarAnulacionDeReparto(this.dependencias, { ...datos, fecha });
  }
}
