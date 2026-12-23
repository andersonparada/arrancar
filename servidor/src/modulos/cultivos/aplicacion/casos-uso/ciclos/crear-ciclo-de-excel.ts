import { CodigoDeCicloRepetido } from '../../../dominio/errores-de-ciclos.js';
import { CodigosCreados } from '../codigos-creados.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  CargaInicialDeFilaDeCiclo,
  CicloDto,
  SolicitudDeFilaDeCiclo,
  SolicitudDeParcelaDeCiclo,
} from '../../dto/ciclo.dto.js';
import {
  filaConCostoAlCorte,
  type CargarFilaDeCiclo,
  type FilaDeCicloCargada,
} from '../carga-inicial/cargar-fila-de-ciclo.js';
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
 * reglas del formulario. Por eso las filas de un mismo ciclo van juntas. Un código que ya existía antes del archivo se
 * rechaza: importar no edita ciclos (eso pide `cultivos.ciclos.editar`). Con carga inicial, la fila trae además la siembra
 * real y un rubro con su costo acumulado al corte; una fila siguiente cuya parcela el ciclo ya tiene solo suma ese costo.
 */
export class CrearCicloDeExcel {
  private readonly creados = new CodigosCreados();

  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      repositorio: RepositorioCiclos;
      consultas: ConsultasCiclos;
    },
    private readonly casos: { crear: CrearCiclo; editar: EditarCiclo; cargaInicial: CargarFilaDeCiclo },
  ) {}

  /**
   * @throws CodigoDeCicloRepetido si el código ya era de un ciclo que no creó este archivo.
   * @throws las mismas que `CrearCiclo` y `EditarCiclo`.
   */
  ejecutar(operador: Operador, fila: SolicitudDeFilaDeCiclo): Promise<FilaDeCicloCargada> {
    const { cantidad, unidad, varasPorLadoDeCuerda, factorDeOcupacion, parcelaId, ...resto } = fila;
    const { fechaDeSiembra, fechaDeCorte, rubroDelSaldoId, costoAcumulado, ...ciclo } = resto;
    const parcela = { parcelaId, cantidad, unidad, varasPorLadoDeCuerda, factorDeOcupacion };
    const carga = { fechaDeSiembra, fechaDeCorte, rubroDelSaldoId, costoAcumulado };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const existente = await this.dependencias.repositorio.buscarPorCodigo(ciclo.codigo);
      const resultado = existente
        ? await this.sumarAlExistente(operador, { existente, ciclo, parcela, carga })
        : await this.crearNuevo(operador, { ...ciclo, parcelas: [parcela] });
      return this.casos.cargaInicial.ejecutar(operador, { ciclo: resultado, carga });
    });
  }

  /** Suma la parcela al ciclo que este archivo ya creó; si la parcela ya estaba y la fila trae costo, solo suma el costo. */
  private async sumarAlExistente(
    operador: Operador,
    entrada: {
      existente: { id: { valor: string } };
      ciclo: { codigo: string };
      parcela: SolicitudDeParcelaDeCiclo;
      carga: CargaInicialDeFilaDeCiclo;
    },
  ): Promise<CicloDto> {
    const { existente, ciclo, parcela, carga } = entrada;
    if (!this.creados.contiene(operador, ciclo.codigo)) throw new CodigoDeCicloRepetido(ciclo.codigo);
    const actual = await this.dependencias.consultas.obtener(existente.id.valor);
    const yaLaTiene = actual.parcelas.some(({ parcelaId }) => parcelaId === parcela.parcelaId);
    if (yaLaTiene && filaConCostoAlCorte(carga)) return actual;
    return sumarParcelaAlCiclo(this.casos.editar, { operador, actual }, parcela);
  }

  private async crearNuevo(operador: Operador, solicitud: Parameters<CrearCiclo['ejecutar']>[1]): Promise<CicloDto> {
    const creado = await this.casos.crear.ejecutar(operador, solicitud);
    this.creados.agregar(operador, solicitud.codigo);
    return creado;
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
