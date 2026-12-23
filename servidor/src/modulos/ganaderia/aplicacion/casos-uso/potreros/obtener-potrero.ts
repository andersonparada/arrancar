import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PotreroDto } from '../../dto/potrero.dto.js';
import { conCarga, type DependenciasDePotreros } from './dependencias-de-potreros.js';

export class ObtenerPotrero {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDePotreros,
      'unidadDeTrabajo' | 'consultas' | 'configuracion' | 'reloj'
    >,
  ) {}

  /** @throws RecursoNoEncontrado si la parcela no existe o es de una finca que el usuario no ve. */
  ejecutar(operador: Operador, parcelaId: string): Promise<PotreroDto> {
    const { unidadDeTrabajo, consultas, configuracion, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fila = await consultas.obtener(parcelaId);
      const grupos = (await consultas.gruposActuales(parcelaId)).get(parcelaId) ?? [];
      return conCarga(fila, grupos, {
        kgPorUnidadAnimal: await configuracion.kgPorUnidadAnimal(operador),
        dePastoreo: await consultas.parcelasDePastoreo(await reloj.hoy(operador)),
      });
    });
  }
}
