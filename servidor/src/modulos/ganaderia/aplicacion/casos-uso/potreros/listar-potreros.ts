import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PotreroDto } from '../../dto/potrero.dto.js';
import { conCarga, type DependenciasDePotreros } from './dependencias-de-potreros.js';

/** Las parcelas que el usuario ve, con sus datos de potrero y la carga que tienen hoy, ordenadas por código. */
export class ListarPotreros {
  constructor(
    private readonly dependencias: Pick<DependenciasDePotreros, 'unidadDeTrabajo' | 'consultas' | 'configuracion'>,
  ) {}

  ejecutar(operador: Operador): Promise<PotreroDto[]> {
    const { unidadDeTrabajo, consultas, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const kg = await configuracion.kgPorUnidadAnimal(operador);
      const filas = await consultas.listar();
      const grupos = await consultas.gruposActuales();
      return filas.map((fila) => conCarga(fila, grupos.get(fila.parcelaId) ?? [], kg));
    });
  }
}
