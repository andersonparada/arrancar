import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenInvalida } from '../../../dominio/errores.js';
import type { Orden } from '../../../dominio/orden.js';
import type { OrdenDto } from '../../dto/orden.dto.js';
import {
  CORRELATIVO_DE_ORDENES,
  exigirRevisionVista,
  ordenBloqueada,
  ordenLeida,
  type DependenciasDeEnvio,
} from './dependencias.js';
import { montosDeLaOrden } from './montos.js';

export interface PedidoDeEnvio {
  ordenId: string;
  /** La revisión que vio quien envía. */
  revision: number;
}

export class EnviarOrden {
  constructor(private readonly dependencias: DependenciasDeEnvio) {}

  /**
   * Saca la orden del borrador: le da número, la fecha de envío del servidor y la copia de la versión. Sin
   * autorización queda vigente.
   * @throws OrdenNoEditable u OrdenCambiada.
   */
  ejecutar(operador: Operador, { ordenId, revision }: PedidoDeEnvio): Promise<OrdenDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const orden = await ordenBloqueada(this.dependencias, ordenId);
      orden.exigirEnviable();
      exigirRevisionVista(orden, revision);
      await this.exigirProveedorActivo(orden);
      await this.exigirBodegaSiLaUsa(operador, ordenId);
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

  /** Un borrador puede haber quedado pidiendo para una bodega que la cuenta ya no lleva. */
  private async exigirBodegaSiLaUsa(operador: Operador, ordenId: string): Promise<void> {
    const { lineas } = await ordenLeida(this.dependencias, ordenId);
    const usaBodega = lineas.some((l) => l.destinoDelCosto === 'inventario' || l.articuloId || l.unidadId);
    if (usaBodega && !(await this.dependencias.modulosActivos.activosPara(operador.cuentaId)).has('inventarios'))
      throw new OrdenInvalida('Esta empresa ya no lleva bodega: corrija la orden antes de enviarla.');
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
