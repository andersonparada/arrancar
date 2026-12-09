import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CicloInvalido } from '../../../dominio/errores-de-ciclos.js';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import { cicloExistente, pedidoDeAreaDe, type DependenciasDeCiclos } from './dependencias-de-ciclos.js';

export class RegistrarSiembra {
  constructor(private readonly dependencias: DependenciasDeCiclos) {}

  /**
   * Anota la fecha real de siembra: el ciclo pasa a «en curso» y ocupa la parcela desde ese día, así que se vuelven a
   * comprobar el uso y el área.
   * @throws RecursoNoEncontrado si el ciclo no existe o el operador no lo ve.
   * @throws CicloNoAbierto si está cerrado o anulado.
   * @throws CicloInvalido si la fecha es futura o no es válida.
   */
  ejecutar(operador: Operador, entrada: { cicloId: string; fecha: string }): Promise<CicloDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj, validador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ciclo = await cicloExistente(repositorio, entrada.cicloId);
      if (entrada.fecha > (await reloj.hoy(operador))) throw new CicloInvalido('La siembra no puede ser futura.');
      ciclo.registrarSiembra(entrada.fecha);
      await validador.validar(operador, pedidoDeAreaDe(ciclo, parcelasDe(ciclo)));
      await repositorio.guardar(ciclo);
      return consultas.obtener(entrada.cicloId);
    });
  }
}

function parcelasDe(ciclo: Parameters<typeof pedidoDeAreaDe>[0]) {
  return ciclo.instantanea().parcelas;
}
