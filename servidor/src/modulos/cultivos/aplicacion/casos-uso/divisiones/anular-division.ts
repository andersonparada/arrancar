import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { DivisionDeCiclo } from '../../../dominio/division-de-ciclo.js';
import {
  DivisionConAjustesAVariacion,
  DivisionConDivisionesPosteriores,
  DivisionConMovimientos,
  DivisionYaAnulada,
} from '../../../dominio/errores-de-divisiones.js';
import { devolverPresupuesto } from './devolver-presupuesto.js';
import { devolverParcelas } from '../../../dominio/parcelas-de-division.js';
import type { DivisionDto, VistaDeDivisiones } from '../../dto/division.dto.js';
import { exigirCostos } from '../asignaciones/dependencias-de-asignaciones.js';
import { pedidoDeAreaDe } from '../ciclos/dependencias-de-ciclos.js';
import { comprobarAsociadosDelPrincipal } from '../ciclos/comprobar-asociados-del-principal.js';
import { cicloAbiertoParaLabores } from '../labores/dependencias-de-labores.js';
import type { DependenciasDeDivisiones } from './dependencias-de-divisiones.js';
import { AVISO_DE_PRODUCCION_CAMBIADA, restaurarProduccionesEsperadas } from './restaurar-producciones-esperadas.js';
import { trasladarEnElAuxiliar } from './filas-de-traslado.js';

export class AnularDivision {
  constructor(private readonly dependencias: DependenciasDeDivisiones) {}

  /**
   * Deshace la división: el ciclo nuevo se anula, sus parcelas y su área vuelven al origen y el costo que pasó vuelve
   * (el auxiliar agrega las filas contrarias, no borra nada). Solo se puede si el ciclo nuevo no tiene más que la fila
   * del traslado, y lo que se le rebajó al presupuesto del origen se le devuelve. La fecha de la anulación es hoy, o la de la división si fuera posterior.
   * @throws SinPermisoDeCostos si el operador no ve costos.
   * @throws RecursoNoEncontrado si la división no existe o el operador no la ve.
   * @throws DivisionYaAnulada si ya estaba anulada.
   * @throws DivisionConMovimientos si el ciclo nuevo ya tiene movimientos propios.
   * @throws DivisionConDivisionesPosteriores si el origen tiene otra división vigente más reciente.
   * Al anular, el origen recupera la producción esperada del principal y de los coproductos que tenía antes de dividir,
   * salvo que alguien la haya cambiado después: entonces conserva la actual y la respuesta lleva un aviso.
   * @throws DivisionConAjustesAVariacion si parte del costo tardío ya fue a variación de producción.
   * @throws CicloConAsociadosAbiertos si el ciclo nuevo tiene ciclos asociados abiertos.
   * @throws LaborDeCicloCerrado si el origen o el nuevo están cerrados o anulados.
   * @throws DivisionInvalida si falta el motivo.
   */
  ejecutar(
    operador: Operador,
    entrada: { divisionId: string; motivo: string; vista: VistaDeDivisiones },
  ): Promise<DivisionDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirCostos(entrada.vista);
      // Orden de candados (CU-6e): ciclo de origen, división y ciclo nuevo; es el mismo del reparto del costo tardío.
      const anterior = await consultas.obtener(entrada.divisionId);
      if (anterior.estado === 'anulada') throw new DivisionYaAnulada();
      const origen = await cicloAbiertoParaLabores(this.dependencias.ciclos, anterior.cicloDeOrigenId);
      const division = await this.bloqueada(entrada.divisionId);
      const fecha = await this.fechaDeAnulacion(operador, anterior.fecha);
      division.anular({ fecha, motivo: entrada.motivo });
      const nuevo = await cicloAbiertoParaLabores(this.dependencias.ciclos, anterior.cicloNuevoId);
      const avisar = await this.deshacer({ division, origen, nuevo, operador }, entrada.motivo);
      await this.cerrar(division, { fecha, anterior, motivo: entrada.motivo.trim() });
      const anulada = await consultas.obtener(entrada.divisionId);
      return avisar ? { ...anulada, avisos: [AVISO_DE_PRODUCCION_CAMBIADA] } : anulada;
    });
  }

  /** El costo vuelve al origen (filas contrarias en el auxiliar), la división queda anulada y consta en la auditoría. */
  private async cerrar(
    division: DivisionDeCiclo,
    { fecha, anterior, motivo }: { fecha: string; anterior: DivisionDto; motivo: string },
  ): Promise<void> {
    await trasladarEnElAuxiliar(this.dependencias.auxiliar, division, { fecha, esReversa: true });
    await this.dependencias.repositorio.guardarAnulacion(division);
    const registroId = anterior.id;
    const recurso = 'cultivos.divisiones-de-ciclo';
    await this.dependencias.auditoria.registrar({ recurso, registroId, accion: 'anular', anterior, motivo });
  }

  private async fechaDeAnulacion(operador: Operador, deLaDivision: string): Promise<string> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    return hoy > deLaDivision ? hoy : deLaDivision;
  }

  private async bloqueada(divisionId: string): Promise<DivisionDeCiclo> {
    const division = await this.dependencias.repositorio.buscarBloqueando(Identificador.desde(divisionId));
    if (!division) throw new RecursoNoEncontrado('La división');
    return division;
  }

  /** Anula el ciclo nuevo y le devuelve al origen sus parcelas y su área, que debe seguir cabiendo en la parcela. */
  private async deshacer(
    entrada: { division: DivisionDeCiclo; origen: Ciclo; nuevo: Ciclo; operador: Operador },
    motivo: string,
  ): Promise<boolean> {
    const { division, origen, nuevo, operador } = entrada;
    const { ciclos, validador } = this.dependencias;
    await this.exigirDeshacible(division, nuevo);
    await comprobarAsociadosDelPrincipal(this.dependencias.referencias, { cicloId: nuevo.id.valor, parcelas: [] });
    await this.anularElNuevo(nuevo, { fecha: division.instantanea().anulacion?.fecha as string, motivo });
    const parcelas = devolverParcelas(origen.instantanea().parcelas, nuevo.instantanea().parcelas);
    const divisionId = division.id.valor;
    const producciones = await restaurarProduccionesEsperadas(this.dependencias, operador, { divisionId, origen });
    origen.cambiarParcelas(parcelas, producciones.produccionEsperada);
    await validador.validar(operador, pedidoDeAreaDe(origen, parcelas));
    await ciclos.guardar(origen);
    await devolverPresupuesto(this.dependencias, division, operador);
    return producciones.avisar;
  }

  /** Sin movimientos propios en el ciclo nuevo, sin divisiones más recientes y sin ajustes que pasaron por variación (a ella o desde ella). */
  private async exigirDeshacible(division: DivisionDeCiclo, nuevo: Ciclo): Promise<void> {
    const { costos, repositorio } = this.dependencias;
    if (await costos.tieneMovimientosPropios(nuevo.id.valor, division.id.valor)) throw new DivisionConMovimientos();
    if (await repositorio.hayPosterior(division)) throw new DivisionConDivisionesPosteriores();
    if (division.instantanea().ajustes.some((ajuste) => ajuste.tratamiento !== 'al_ciclo'))
      throw new DivisionConAjustesAVariacion();
  }

  /** El ciclo nuevo se anula y queda en la auditoría de los ciclos como estaba. */
  private async anularElNuevo(nuevo: Ciclo, { fecha, motivo }: { fecha: string; motivo: string }): Promise<void> {
    const { ciclos, consultasDeCiclos, auditoria } = this.dependencias;
    const registroId = nuevo.id.valor;
    const anterior = await consultasDeCiclos.obtener(registroId);
    nuevo.anular({ fecha, motivo: `División anulada: ${motivo.trim()}`.slice(0, 300) });
    await ciclos.guardar(nuevo);
    await auditoria.registrar({
      recurso: 'cultivos.ciclos',
      registroId,
      accion: 'anular',
      anterior,
      motivo: 'División anulada',
    });
  }
}
