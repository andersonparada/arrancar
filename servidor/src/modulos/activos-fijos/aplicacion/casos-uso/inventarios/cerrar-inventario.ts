import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { InventarioConPendientes } from '../../../dominio/errores-de-inventario.js';
import { sobranteDe } from '../../../dominio/propuestas-de-inventario.js';
import type { InventarioDto } from '../../dto/inventario.dto.js';
import type { NuevoSobrante } from '../../puertos/repositorio-inventarios.js';
import { exigirExistente, type DependenciasDeInventarios } from './dependencias-de-inventarios.js';

/** Lo que se pide al cerrar. */
export interface CierreSolicitado {
  inventarioId: string;
  /** Confirma que los activos sin contar se dejan como no encontrados. */
  confirmarPendientes: boolean;
}

export class CerrarInventario {
  constructor(private readonly dependencias: DependenciasDeInventarios) {}

  /**
   * Cierra el inventario: los activos sin contar quedan como no encontrados (solo con `confirmarPendientes`), las unidades
   * de más de un grupo se anotan como sobrantes y el resultado trae lo que el inventario propone hacer (dar de baja el
   * faltante, dividiendo el grupo si hace falta, y trasladar lo hallado en otra localidad). No hace nada de eso: cada
   * propuesta se confirma después con su permiso.
   * @throws RecursoNoEncontrado si el inventario no existe.
   * @throws InventarioNoEnCurso si ya se cerró o se anuló.
   * @throws InventarioConPendientes si quedan activos sin contar y no se confirmó.
   */
  ejecutar(operador: Operador, solicitud: CierreSolicitado): Promise<InventarioDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.cerrar(operador, solicitud));
  }

  private async cerrar(operador: Operador, solicitud: CierreSolicitado): Promise<InventarioDto> {
    const { repositorio, consultas } = this.dependencias;
    const { inventarioId } = solicitud;
    const inventario = exigirExistente(await repositorio.buscarBloqueando(inventarioId));
    inventario.exigirEnCurso();
    const autor = { usuarioId: operador.usuarioId, ahora: new Date() };
    const pendientes = await repositorio.contarPendientes(inventarioId);
    if (pendientes > 0 && !solicitud.confirmarPendientes) throw new InventarioConPendientes(pendientes);
    await repositorio.dejarPendientesComoNoEncontrados(inventarioId, autor);
    await this.anotarSobrantes(operador, inventarioId);
    inventario.cerrar(autor);
    await repositorio.guardar(inventario);
    return consultas.obtener(inventarioId);
  }

  /** Las unidades de más de un grupo (se hallaron 52 de 50) son sobrantes: no hay activo al que sumarlas. */
  private async anotarSobrantes(operador: Operador, inventarioId: string): Promise<void> {
    const { consultas, repositorio } = this.dependencias;
    const lineas = await consultas.lineasParaProponer(inventarioId);
    const sobrantes: NuevoSobrante[] = lineas
      .filter((linea) => sobranteDe(linea) > 0)
      .map((linea) => ({
        inventarioId,
        empresaId: operador.empresaId,
        descripcion: `${sobranteDe(linea)} unidades de más de ${linea.codigo}: ${linea.descripcion}`.slice(0, 300),
        codigoLeido: linea.codigo.slice(0, 60),
      }));
    if (sobrantes.length > 0) await repositorio.agregarSobrantes(sobrantes);
  }
}
