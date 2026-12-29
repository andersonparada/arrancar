import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { cerrarResolucion } from '../../../dominio/resolucion-fiscal.js';
import type { RepositorioDeResoluciones, ResolucionRegistrada } from '../../puertos/repositorio-de-resoluciones.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeResoluciones;
  auditoria: Auditoria;
}

export class CerrarResolucion {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado, ResolucionYaCerrada o ResolucionNoValida. */
  ejecutar(
    operador: Operador,
    { resolucionId, vigenteHasta }: { resolucionId: string; vigenteHasta: string },
  ): Promise<ResolucionRegistrada> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await repositorio.buscar(resolucionId);
      if (!anterior) throw new RecursoNoEncontrado('La resolución');
      const cerrada = cerrarResolucion(anterior, vigenteHasta);
      await repositorio.cerrar(resolucionId, vigenteHasta);
      await auditoria.registrar({
        recurso: 'facturacion-fel.datos-del-emisor',
        registroId: resolucionId,
        accion: 'cerrar',
        anterior,
      });
      return cerrada;
    });
  }
}
