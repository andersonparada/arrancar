import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Correo } from '../../../../core/compartido/dominio/objetos-valor/correo.js';
import type { DatosDelEmisor, RepositorioDelEmisor } from '../../puertos/repositorio-del-emisor.js';
import { SIN_DATOS_DEL_EMISOR } from './obtener-datos-del-emisor.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDelEmisor;
  auditoria: Auditoria;
}

export class GuardarDatosDelEmisor {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws CorreoInvalido */
  ejecutar(operador: Operador, { correoDeCopia }: { correoDeCopia: string | null }): Promise<DatosDelEmisor> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    const correo = correoDeCopia ? Correo.crear(correoDeCopia).valor : null;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = (await repositorio.obtener()) ?? SIN_DATOS_DEL_EMISOR;
      const datos = { ...anterior, correoDeCopia: correo };
      await repositorio.guardar(datos);
      if (anterior.correoDeCopia !== correo) {
        await auditoria.registrar({
          recurso: 'facturacion-fel.datos-del-emisor',
          registroId: operador.empresaId,
          accion: 'configurar',
          anterior,
        });
      }
      return datos;
    });
  }
}
