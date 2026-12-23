import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AjusteInvalido } from '../../../dominio/errores-de-ajuste.js';
import { SoporteNoCorregible } from '../../errores-de-soporte-y-factura.js';
import { RECURSO_DE_AJUSTES } from '../ajustes/dependencias-de-ajustes.js';
import { tomarAjuste } from './apoyo.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

export interface SolicitudDeArchivoDeSoporte {
  ajusteId: string;
  contenido: Buffer;
  nombre: string | null;
}

/**
 * Sube un archivo sin ligarlo todavía (§INV-SF G.2): lo liga después quien lo subió, al completar, corregir o cambiar
 * la línea de un inventario físico. Sirve en un ajuste aprobado y en uno de conteo que espera aprobación.
 */
export class GuardarArchivoDeSoporte {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /**
   * @throws RecursoNoEncontrado si el ajuste no existe o no se ve su bodega.
   * @throws SoporteNoCorregible si se rechazó o anuló; AjusteInvalido si es uno escrito a mano que espera aprobación.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si no se acepta el archivo.
   */
  async ejecutar(operador: Operador, pedido: SolicitudDeArchivoDeSoporte): Promise<{ archivoId: string }> {
    const { unidadDeTrabajo, soportes } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, () => this.exigirQueAdmita(pedido.ajusteId));
    const revisado = await soportes.revisar(operador, pedido.contenido, pedido.nombre);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.exigirQueAdmita(pedido.ajusteId);
      const guardado = await soportes.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_AJUSTES });
      return { archivoId: guardado.id };
    });
  }

  private async exigirQueAdmita(ajusteId: string): Promise<void> {
    const { ajuste } = await tomarAjuste(this.dependencias, ajusteId);
    if (ajuste.estado === 'aprobado') return;
    if (ajuste.estado !== 'por_aprobar') throw new SoporteNoCorregible();
    if (ajuste.origen !== 'conteo') {
      throw new AjusteInvalido('Mientras espera aprobación, el archivo lo sube quien registra el ajuste en su línea.');
    }
  }
}
