import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PlantacionInvalida } from '../../../dominio/errores-de-ciclos.js';
import type { SolicitudDeSuperficie } from '../../dto/ciclo.dto.js';
import type { PlantacionDto, SolicitudDeFilaDePlantacion } from '../../dto/plantacion.dto.js';
import type { ConsultasCiclos } from '../../puertos/repositorio-ciclos.js';
import { sumarParcelaAlCiclo } from '../ciclos/crear-ciclo-de-excel.js';
import type { EditarCiclo } from '../ciclos/editar-ciclo.js';
import type { CrearPlantacion } from './crear-plantacion.js';
import { plantacionExistente, type DependenciasDePlantaciones } from './dependencias-de-plantaciones.js';

/**
 * Una fila del Excel de plantaciones: la plantación con una de sus parcelas. La primera fila de un código la crea; las
 * siguientes con el mismo código le suman su parcela (también a su ciclo de formación, que es quien comprueba el uso y
 * el área). Las demás columnas de esas filas se ignoran. Por eso las filas de una misma plantación van juntas.
 */
export class CrearPlantacionDeExcel {
  constructor(
    private readonly dependencias: DependenciasDePlantaciones,
    private readonly crear: CrearPlantacion,
    private readonly ciclos: { editar: EditarCiclo; consultas: ConsultasCiclos },
  ) {}

  /** @throws las mismas que `CrearPlantacion` y `EditarCiclo`. */
  ejecutar(operador: Operador, fila: SolicitudDeFilaDePlantacion): Promise<PlantacionDto> {
    const { cantidad, unidad, varasPorLadoDeCuerda, parcelaId, ...datos } = fila;
    const parcela = { parcelaId, cantidad, unidad, varasPorLadoDeCuerda };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const existente = await this.dependencias.repositorio.buscarPorCodigo(datos.codigo);
      if (!existente)
        return this.crear.ejecutar(operador, { ...datos, nombreDelCicloDeFormacion: null, parcelas: [parcela] });
      return this.sumarParcela(operador, existente.id.valor, parcela);
    });
  }

  private async sumarParcela(
    operador: Operador,
    plantacionId: string,
    parcela: SolicitudDeSuperficie,
  ): Promise<PlantacionDto> {
    const { repositorio, consultas, conversor } = this.dependencias;
    const actual = await consultas.obtener(plantacionId);
    if (!actual.cicloDeFormacionId)
      throw new PlantacionInvalida('La plantación ya no tiene un ciclo de formación abierto.');
    const ciclo = await this.ciclos.consultas.obtener(actual.cicloDeFormacionId);
    await sumarParcelaAlCiclo(this.ciclos.editar, { operador, actual: ciclo }, { ...parcela, factorDeOcupacion: '1' });
    const plantacion = await plantacionExistente(repositorio, plantacionId);
    const superficieCentesimas = await conversor.centesimas(operador, parcela);
    plantacion.agregarParcela({ parcelaId: parcela.parcelaId, superficieCentesimas });
    await repositorio.guardar(plantacion);
    return consultas.obtener(plantacionId);
  }
}
