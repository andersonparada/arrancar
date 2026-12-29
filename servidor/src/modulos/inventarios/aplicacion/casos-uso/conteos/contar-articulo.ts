import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirEnCurso, revisarConteoDeUnaLinea } from '../../../dominio/conteo.js';
import { ConteoInvalido } from '../../../dominio/errores-de-conteo.js';
import type { ResultadoDeConteoDeArticulo, SolicitudDeConteoDeArticulo } from '../../dto/conteo.dto.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import { exigirSinSobra } from './exigir-sin-sobra.js';
import type { ConteoGuardado } from '../../puertos/repositorio-de-conteos.js';
import { buscarConteo, type DependenciasDeConteos } from './dependencias-de-conteos.js';

export class ContarArticulo {
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeConteos) {
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /**
   * Anota lo que se contó de un artículo (y lote) del conteo en curso (§6.10), por su id o por su código o código de
   * barras. Se puede volver a contar: gana la última lectura, con su hora. Un artículo que no estaba en la lista se
   * agrega con existencia teórica cero (en un conteo parcial, solo si es de su categoría). La cantidad puede ir en
   * otra unidad del artículo.
   * @throws RecursoNoEncontrado si el conteo, el artículo, el lote o la unidad no existen.
   * @throws ConteoNoEnCurso, ConteoInvalido (cantidad negativa, o artículo de otra categoría), ElementoInactivo,
   *   LoteObligatorio, UnidadSinConversion.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeConteoDeArticulo): Promise<ResultadoDeConteoDeArticulo> {
    const { unidadDeTrabajo, consultasDeConteos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await buscarConteo(this.dependencias, solicitud.conteoId, 'compartido');
      exigirEnCurso(conteo.estado);
      const articuloId = await this.articuloDe(solicitud);
      await this.exigirDeLaCategoria(conteo, articuloId);
      const { loteId } = await this.guardar(operador, { conteoId: conteo.id, articuloId, solicitud });
      return {
        linea: await consultasDeConteos.linea(conteo.id, { articuloId, loteId }),
        resumen: await consultasDeConteos.resumen(conteo.id),
      };
    });
  }

  /** Anota lo contado, ya en la unidad base y revisado, con quién y cuándo (gana la última lectura). */
  private async guardar(
    operador: Operador,
    datos: { conteoId: string; articuloId: string; solicitud: SolicitudDeConteoDeArticulo },
  ) {
    const { articuloId, solicitud } = datos;
    const { loteId, contado, observacion, articulo } = await this.resolver(solicitud, articuloId);
    if (articulo.llevaExistencia === false) {
      await exigirSinSobra(this.dependencias, { conteoId: datos.conteoId, loteId, contado, articulo });
    }
    await this.dependencias.conteos.contar(datos.conteoId, {
      articuloId,
      loteId,
      contado,
      observacion,
      leidoPorCodigo: solicitud.articuloId === null,
      contadoPor: operador.usuarioId,
      contadoEn: new Date(),
    });
    return { loteId };
  }

  private async articuloDe({ articuloId, codigo }: SolicitudDeConteoDeArticulo): Promise<string> {
    if (articuloId) return articuloId;
    if (!codigo?.trim()) throw new ConteoInvalido('Indique el artículo o su código.');
    const encontrado = await this.dependencias.conteos.articuloPorCodigo(codigo.trim());
    if (!encontrado) throw new RecursoNoEncontrado('El artículo');
    return encontrado;
  }

  private async exigirDeLaCategoria(conteo: ConteoGuardado, articuloId: string): Promise<void> {
    const articulo = await this.dependencias.conteos.categoriaDelArticulo(articuloId);
    if (!articulo) throw new RecursoNoEncontrado('El artículo');
    if (conteo.categoriaId && articulo.categoriaId !== conteo.categoriaId) {
      throw new ConteoInvalido('El artículo no es de la categoría que se está contando.');
    }
  }

  /** Lo contado, en la unidad base del artículo y ya revisado. */
  private async resolver(solicitud: SolicitudDeConteoDeArticulo, articuloId: string) {
    const { renglones, articulos } = await this.resolutor.resolver([
      {
        articuloId,
        loteId: solicitud.loteId,
        unidadId: solicitud.unidadId,
        cantidad: solicitud.contado,
        costoTotal: null,
      },
    ]);
    const renglon = renglones[0]!;
    const revisado = revisarConteoDeUnaLinea({ contado: renglon.cantidad, observacion: solicitud.observacion });
    return { loteId: renglon.loteId, articulo: articulos.get(articuloId)!, ...revisado };
  }
}
