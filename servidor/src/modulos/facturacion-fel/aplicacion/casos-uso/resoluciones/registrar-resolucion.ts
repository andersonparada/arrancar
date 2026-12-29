import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { validarResolucion, type ResolucionFiscal } from '../../../dominio/resolucion-fiscal.js';
import type { RepositorioDeResoluciones, ResolucionRegistrada } from '../../puertos/repositorio-de-resoluciones.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeResoluciones;
  auditoria: Auditoria;
}

export class RegistrarResolucion {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws ResolucionNoValida, o el error de traslape si ya rige otra de la misma clase en esas fechas. */
  ejecutar(operador: Operador, resolucion: ResolucionFiscal): Promise<ResolucionRegistrada> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    const valida = validarResolucion(resolucion);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const registrada = await repositorio.agregar(valida);
      await auditoria.registrar({
        recurso: 'facturacion-fel.datos-del-emisor',
        registroId: registrada.id,
        accion: 'crear',
        anterior: registrada,
      });
      return registrada;
    });
  }
}
