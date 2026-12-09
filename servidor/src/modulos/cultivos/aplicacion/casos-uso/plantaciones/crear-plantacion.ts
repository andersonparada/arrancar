import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { PlantacionInvalida } from '../../../dominio/errores-de-ciclos.js';
import { Plantacion } from '../../../dominio/plantacion.js';
import type { SolicitudDeCiclo } from '../../dto/ciclo.dto.js';
import type { PlantacionDto, SolicitudDePlantacion } from '../../dto/plantacion.dto.js';
import type { CrearCiclo } from '../ciclos/crear-ciclo.js';
import {
  exigirCultivoDePlantacion,
  exigirVariedadDelCultivo,
  type DependenciasDePlantaciones,
} from './dependencias-de-plantaciones.js';

/** Los m² de cada parcela, convertidos de lo que el usuario escribió. */
async function parcelasConvertidas(
  dependencias: DependenciasDePlantaciones,
  operador: Operador,
  s: SolicitudDePlantacion,
) {
  const convertidas = [];
  for (const parcela of s.parcelas) {
    const superficieCentesimas = await dependencias.conversor.centesimas(operador, parcela);
    convertidas.push({ parcelaId: parcela.parcelaId, superficieCentesimas });
  }
  return convertidas;
}

/** El ciclo de formación que se abre con la plantación: mismas parcelas y áreas, desde su siembra. */
function cicloDeFormacion(s: SolicitudDePlantacion, plantacionId: string): SolicitudDeCiclo {
  return {
    codigo: `F-${s.codigo}`.slice(0, 20),
    nombre: s.nombreDelCicloDeFormacion ?? `Formación ${s.codigo}`,
    localidadId: s.localidadId,
    clase: 'formacion',
    cultivoId: s.cultivoId,
    variedadId: s.variedadId,
    destinoId: null,
    plantacionId,
    asociadoACicloId: null,
    fechaDeSiembraPlaneada: s.fechaDeSiembra,
    fechaDeCosechaEsperada: null,
    produccionEsperada: null,
    observaciones: null,
    parcelas: s.parcelas.map((parcela) => ({ ...parcela, factorDeOcupacion: '1' })),
  };
}

export class CrearPlantacion {
  constructor(
    private readonly dependencias: DependenciasDePlantaciones,
    private readonly crearCiclo: CrearCiclo,
  ) {}

  /**
   * Crea la plantación en formación y abre su ciclo de formación con las mismas parcelas, en una sola transacción; las
   * parcelas deben tener uso de cultivo permanente en la fecha de siembra.
   * @throws RecursoNoEncontrado si la localidad, el cultivo, la variedad o una parcela no existen o el operador no los ve.
   * @throws PlantacionInvalida, ParcelaSinUsoDeCultivo o AreaSembradaMayorQueUtil si no cumple las reglas.
   * @throws RecursoDuplicado si repite el código.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDePlantacion): Promise<PlantacionDto> {
    const { unidadDeTrabajo, repositorio, consultas, referencias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirCultivoDePlantacion(referencias, solicitud.cultivoId);
      if (!(await referencias.localidadActiva(solicitud.localidadId)))
        throw new PlantacionInvalida('La localidad está inactiva.');
      await exigirVariedadDelCultivo(referencias, solicitud);
      const { parcelas: _escritas, nombreDelCicloDeFormacion: _nombre, ...datos } = solicitud;
      const parcelas = await parcelasConvertidas(this.dependencias, operador, solicitud);
      const plantacion = Plantacion.crear(Identificador.desde(operador.empresaId), { ...datos, parcelas });
      await repositorio.agregar(plantacion);
      await this.crearCiclo.crearDentro(operador, cicloDeFormacion(solicitud, plantacion.id.valor));
      return consultas.obtener(plantacion.id.valor);
    });
  }
}
