import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { InventarioInvalido } from '../../../dominio/errores-de-inventario.js';
import type { SobranteDeInventarioDto, SolicitudDeSobrante } from '../../dto/inventario.dto.js';
import { exigirExistente, type DependenciasDeInventarios } from './dependencias-de-inventarios.js';

const DESCRIPCION_MAXIMA = 300;
const CODIGO_MAXIMO = 60;

export class RegistrarSobrante {
  constructor(private readonly dependencias: DependenciasDeInventarios) {}

  /**
   * Anota algo que apareció sin estar en la lista del inventario (sin código o con un código que no es de ningún activo).
   * @throws RecursoNoEncontrado si el inventario no existe.
   * @throws InventarioNoEnCurso si ya se cerró o se anuló.
   * @throws InventarioInvalido si falta la descripción o algún texto es muy largo.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeSobrante): Promise<SobranteDeInventarioDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, solicitud));
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeSobrante): Promise<SobranteDeInventarioDto> {
    const { repositorio, consultas } = this.dependencias;
    const inventario = exigirExistente(await repositorio.buscarParaContar(solicitud.inventarioId));
    inventario.exigirEnCurso();
    const descripcion = solicitud.descripcion.trim();
    const codigoLeido = solicitud.codigoLeido?.trim() || null;
    if (!descripcion || descripcion.length > DESCRIPCION_MAXIMA)
      throw new InventarioInvalido(`Describa lo encontrado (hasta ${DESCRIPCION_MAXIMA} caracteres).`);
    if (codigoLeido && codigoLeido.length > CODIGO_MAXIMO)
      throw new InventarioInvalido(`El código leído no puede pasar de ${CODIGO_MAXIMO} caracteres.`);
    const [id] = await repositorio.agregarSobrantes([
      { inventarioId: solicitud.inventarioId, empresaId: operador.empresaId, descripcion, codigoLeido },
    ]);
    return consultas.sobrante(id!);
  }
}
