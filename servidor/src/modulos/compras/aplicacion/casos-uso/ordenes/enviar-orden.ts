import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenInvalida } from '../../../dominio/errores.js';
import type { Orden } from '../../../dominio/orden.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import { CORRELATIVO_DE_ORDENES, ordenBloqueada, ordenLeida, type DependenciasDeEnvio } from './dependencias.js';
import { montosDeLaOrden } from './montos.js';

export class EnviarOrden {
  constructor(private readonly dependencias: DependenciasDeEnvio) {}

  /**
   * Saca la orden del borrador: le da número, la fecha de envío del servidor y la copia de la versión. Sin
   * autorización queda vigente.
   */
  ejecutar(operador: Operador, ordenId: string): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      orden.exigirEnviable();
      await this.exigirProveedorActivo(orden);
      await this.enviar(operador, orden);
      await repositorio.guardar(orden);
      const enviada = await ordenLeida(this.dependencias, ordenId);
      await repositorio.fotografiar(enviada);
      return enviada;
    });
  }

  private async exigirProveedorActivo(orden: Orden): Promise<void> {
    const proveedor = await this.dependencias.catalogo.proveedor(orden.instantanea().proveedorId);
    if (!proveedor) throw new RecursoNoEncontrado('El proveedor');
    if (!proveedor.activo) throw new OrdenInvalida('El proveedor está inactivo.');
  }

  private async enviar(operador: Operador, orden: Orden): Promise<void> {
    const { correlativos, reloj, ahora } = this.dependencias;
    const { numero: actual, anioDeNumero, moneda, totalConIva } = orden.instantanea();
    const asignado =
      actual === null
        ? await correlativos.siguiente(CORRELATIVO_DE_ORDENES, await reloj.hoy(operador))
        : { numero: actual, anio: anioDeNumero! };
    const montos = await montosDeLaOrden(this.dependencias, operador, { moneda, totalConIva });
    orden.enviar({ ...asignado, en: ahora(), montos });
  }
}
