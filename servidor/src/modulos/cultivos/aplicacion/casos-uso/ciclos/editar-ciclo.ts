import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { ParcelaConLabores } from '../../../dominio/errores-de-labores.js';
import type { ParcelaDeCiclo } from '../../../dominio/parcelas-de-siembra.js';
import type { CicloDto, SolicitudDeEdicionDeCiclo } from '../../dto/ciclo.dto.js';
import { comprobarAsociadosDelPrincipal } from './comprobar-asociados-del-principal.js';
import { comprobarLoCambiable } from './comprobar-referencias-de-ciclo.js';
import {
  cicloExistente,
  parcelasConvertidas,
  pedidoDeAreaDe,
  type DependenciasDeCiclos,
} from './dependencias-de-ciclos.js';

export class EditarCiclo {
  constructor(private readonly dependencias: DependenciasDeCiclos) {}

  /**
   * Cambia el ciclo: nunca su clase, su código, su localidad ni su cultivo. Las parcelas y el área sí, con las mismas
   * reglas de uso y área que al crearlo. Si el ciclo ya está en curso, el cambio queda en la auditoría con las parcelas y
   * el área de antes.
   * @throws RecursoNoEncontrado si el ciclo o algo que nombra no existe o el operador no lo ve.
   * @throws CicloNoAbierto si está cerrado o anulado.
   * @throws CicloInvalido, ParcelaSinUsoDeCultivo o AreaSembradaMayorQueUtil si no cumple las reglas.
   * @throws ParcelaConLabores si quita una parcela que ya tiene labores.
   * @throws CicloConAsociadosAbiertos si es principal y un asociado abierto ya no cabría en sus parcelas o área.
   */
  ejecutar(operador: Operador, entrada: { cicloId: string; solicitud: SolicitudDeEdicionDeCiclo }): Promise<CicloDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloExistente(repositorio, entrada.cicloId);
      const anterior = await consultas.obtener(entrada.cicloId);
      const { parcelas: escritas, ...cambios } = entrada.solicitud;
      const parcelas = await parcelasConvertidas(this.dependencias.conversor, operador, {
        parcelas: escritas,
        esAsociado: !!cambios.asociadoACicloId,
      });
      const antes = ciclo.instantanea().parcelas.map((parcela) => parcela.parcelaId);
      ciclo.cambiarDatos({ ...cambios, parcelas });
      await this.comprobarParcelasQuitadas(entrada.cicloId, { antes, parcelas });
      await this.comprobar(operador, ciclo, parcelas);
      await repositorio.guardar(ciclo);
      if (anterior.estado === 'en_curso')
        await auditoria.registrar({
          recurso: 'cultivos.ciclos',
          registroId: entrada.cicloId,
          accion: 'corregir',
          anterior,
        });
      return consultas.obtener(entrada.cicloId);
    });
  }

  /** Una parcela con labores no sale del ciclo: las labores apuntan a ella. */
  private async comprobarParcelasQuitadas(
    cicloId: string,
    { antes, parcelas }: { antes: string[]; parcelas: ParcelaDeCiclo[] },
  ): Promise<void> {
    const quedan = new Set(parcelas.map((parcela) => parcela.parcelaId));
    const quitadas = antes.filter((parcelaId) => !quedan.has(parcelaId));
    const conLabores = await this.dependencias.referencias.parcelasConLabores(cicloId, quitadas);
    if (conLabores.length > 0) throw new ParcelaConLabores();
  }

  private async comprobar(operador: Operador, ciclo: Ciclo, parcelas: ParcelaDeCiclo[]): Promise<void> {
    const { referencias, validador } = this.dependencias;
    const instantanea = ciclo.instantanea();
    const cicloId = instantanea.id.valor;
    await comprobarLoCambiable(referencias, { ...instantanea, cicloId });
    const pedido = pedidoDeAreaDe(ciclo, parcelas);
    await validador.validar(operador, pedido);
    if (instantanea.asociadoACicloId === null)
      await comprobarAsociadosDelPrincipal(referencias, { cicloId, parcelas: pedido.parcelas });
  }
}
