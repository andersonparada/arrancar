import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  abrirDocumentoAdjunto,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { exigirQueNoSeaSoporte } from '../../../dominio/solicitud/resolver.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { RepositorioDeBandeja } from '../../puertos/repositorio-de-bandeja.js';
import { RECURSO_DE_SOLICITUDES } from '../solicitudes/recurso.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  bandeja: Pick<RepositorioDeBandeja, 'constanciaDe'>;
  conexiones: Pick<RepositorioDeConexiones, 'consultar'>;
  documentos: DocumentosProtegidos;
}

/**
 * La constancia con que una persona confirmó una anulación. Puede traer el cliente y el monto, que la bandeja nunca
 * enseña: la ruta exige el permiso de resolver, como el de quien la subió.
 */
export class AbrirConstancia {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado o SoporteNoActuaPorLaEmpresa */
  ejecutar(operador: Operador, solicitudId: string): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, bandeja, conexiones, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const constancia = await bandeja.constanciaDe(solicitudId);
      if (!constancia) throw new RecursoNoEncontrado('La constancia');
      exigirQueNoSeaSoporte(operador, (await conexiones.consultar(constancia.conexionId))!);
      return abrirDocumentoAdjunto(documentos, {
        ...{ archivoId: constancia.archivoId, recurso: RECURSO_DE_SOLICITUDES },
        ...{ nombre: 'constancia-de-anulacion', descripcion: 'La constancia' },
      });
    });
  }
}
