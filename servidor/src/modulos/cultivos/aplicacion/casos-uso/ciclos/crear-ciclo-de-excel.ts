import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CicloDto, SolicitudDeFilaDeCiclo, SolicitudDeParcelaDeCiclo } from '../../dto/ciclo.dto.js';
import type { CrearCiclo } from './crear-ciclo.js';
import type { EditarCiclo } from './editar-ciclo.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';
import type { ConsultasCiclos } from '../../puertos/repositorio-ciclos.js';

const comoSolicitud = (parcela: CicloDto['parcelas'][number]): SolicitudDeParcelaDeCiclo => ({
  parcelaId: parcela.parcelaId,
  cantidad: parcela.cantidadOriginal ?? '0',
  unidad: parcela.unidadOriginal ?? 'm2',
  varasPorLadoDeCuerda: parcela.varasPorLadoDeCuerda,
  factorDeOcupacion: parcela.factorDeOcupacion,
});

/**
 * Una fila del Excel de ciclos: el ciclo con una de sus parcelas. La primera fila de un código crea el ciclo; las
 * siguientes con el mismo código le suman su parcela (las demás columnas de esas filas se ignoran), con las mismas
 * reglas del formulario. Por eso las filas de un mismo ciclo van juntas.
 */
export class CrearCicloDeExcel {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      repositorio: RepositorioCiclos;
      consultas: ConsultasCiclos;
    },
    private readonly crear: CrearCiclo,
    private readonly editar: EditarCiclo,
  ) {}

  /** @throws las mismas que `CrearCiclo` y `EditarCiclo`. */
  ejecutar(operador: Operador, fila: SolicitudDeFilaDeCiclo): Promise<CicloDto> {
    const { cantidad, unidad, varasPorLadoDeCuerda, factorDeOcupacion, parcelaId, ...ciclo } = fila;
    const parcela = { parcelaId, cantidad, unidad, varasPorLadoDeCuerda, factorDeOcupacion };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const existente = await this.dependencias.repositorio.buscarPorCodigo(ciclo.codigo);
      if (!existente) return this.crear.ejecutar(operador, { ...ciclo, parcelas: [parcela] });
      const actual = await this.dependencias.consultas.obtener(existente.id.valor);
      return sumarParcelaAlCiclo(this.editar, { operador, actual }, parcela);
    });
  }
}

/** Suma una parcela a un ciclo que ya existe, conservando todo lo demás. */
export function sumarParcelaAlCiclo(
  editar: EditarCiclo,
  { operador, actual }: { operador: Operador; actual: CicloDto },
  parcela: SolicitudDeParcelaDeCiclo,
): Promise<CicloDto> {
  return editar.ejecutar(operador, {
    cicloId: actual.id,
    solicitud: { ...conservado(actual), parcelas: [...actual.parcelas.map(comoSolicitud), parcela] },
  });
}

/** Lo editable del ciclo tal como está, para que sumar una parcela no cambie nada más. */
function conservado(actual: CicloDto) {
  return {
    nombre: actual.nombre,
    variedadId: actual.variedadId,
    destinoId: actual.destinoId,
    asociadoACicloId: actual.asociadoACicloId,
    fechaDeSiembraPlaneada: actual.fechaDeSiembraPlaneada,
    fechaDeCosechaEsperada: actual.fechaDeCosechaEsperada,
    produccionEsperada: actual.produccionEsperada,
    observaciones: actual.observaciones,
  };
}
