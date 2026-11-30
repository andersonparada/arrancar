import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { InventarioInvalido } from '../../../dominio/errores-de-inventario.js';
import { contarLinea, type LineaDeInventario } from '../../../dominio/linea-de-inventario.js';
import type { ResultadoDelConteoDto, SolicitudDeConteo } from '../../dto/inventario.dto.js';
import type { ActivoLeido } from '../../puertos/consultas-inventarios.js';
import { exigirExistente, type DependenciasDeInventarios } from './dependencias-de-inventarios.js';
import { anotarComoSobrante } from './sobrante-por-lectura.js';

export class ContarActivo {
  constructor(private readonly dependencias: DependenciasDeInventarios) {}

  /**
   * Anota lo hallado de un activo, que se pide por su id (el del QR) o por su código; se puede volver a contar. Si el
   * activo no es de la lista (es de otra localidad o no existe), queda como sobrante con su código y se avisa de qué
   * localidad es. En un grupo hay que escribir la cantidad encontrada.
   * @throws RecursoNoEncontrado si el inventario no existe, o la localidad donde se encontró.
   * @throws InventarioNoEnCurso si ya se cerró o se anuló.
   * @throws InventarioInvalido si no se dice qué activo es, o la cantidad, la localidad o la observación no valen.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeConteo): Promise<ResultadoDelConteoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.contar(operador, solicitud));
  }

  private async contar(operador: Operador, solicitud: SolicitudDeConteo): Promise<ResultadoDelConteoDto> {
    const { repositorio, activosDelInventario } = this.dependencias;
    const { inventarioId, activoId, codigo } = solicitud;
    if (!activoId && !codigo) throw new InventarioInvalido('Indique el activo por su id o por su código.');
    exigirExistente(await repositorio.buscarParaContar(inventarioId)).exigirEnCurso();
    const activo = await activosDelInventario.buscar({ activoId, codigo });
    const linea = activo ? await repositorio.linea(inventarioId, activo.id) : null;
    if (!activo || !linea) return anotarComoSobrante(this.dependencias, { operador, solicitud, activo });
    return this.contarLinea(operador, { solicitud, activo, linea });
  }

  private async contarLinea(
    operador: Operador,
    { solicitud, activo, linea }: { solicitud: SolicitudDeConteo; activo: ActivoLeido; linea: LineaDeInventario },
  ): Promise<ResultadoDelConteoDto> {
    const { repositorio, consultas, ubicaciones } = this.dependencias;
    const { localidadEncontradaId, inventarioId } = solicitud;
    if (localidadEncontradaId && !(await ubicaciones.localidad(localidadEncontradaId)))
      throw new RecursoNoEncontrado('La localidad');
    const conteo = { ...solicitud, resultado: solicitud.resultado ?? 'encontrado' };
    await repositorio.guardarLinea(contarLinea(linea, conteo, { usuarioId: operador.usuarioId, ahora: new Date() }));
    return {
      tipo: 'linea',
      linea: await consultas.lineaContada(inventarioId, activo.id),
      conteo: await consultas.conteo(inventarioId),
    };
  }
}
