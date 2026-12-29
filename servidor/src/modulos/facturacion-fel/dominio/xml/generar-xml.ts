import type { AnulacionNeutral, DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import type { FraseDelDocumento } from '../documento/resolver-frases.js';
import { armarDocumento } from './armar-documento.js';
import { comprobarEstructura } from './comprobar-estructura.js';
import { escribirXml } from './escritor.js';
import { ANULACION, DOCUMENTO, ESPACIO_DE_LA_ANULACION, ESPACIOS_DE_NOMBRES } from './estructura.js';
import { nodo } from './nodo.js';

/** El XML de un documento ya validado, comprobado contra la tabla de estructura. */
export function generarXmlDeDocumento(documento: DocumentoNeutral, frases: readonly FraseDelDocumento[]): string {
  const raiz = armarDocumento(documento, frases);
  comprobarEstructura(raiz, DOCUMENTO);
  return escribirXml(raiz, ESPACIOS_DE_NOMBRES);
}

export function generarXmlDeAnulacion(anulacion: AnulacionNeutral): string {
  const datos = nodo('dte:DatosGenerales', {
    ID: 'DatosAnulacion',
    // El esquema de la SAT solo admite el UUID en mayúsculas; PostgreSQL lo devuelve en minúsculas.
    NumeroDocumentoAAnular: anulacion.autorizacion.toUpperCase(),
    NITEmisor: anulacion.nitDelEmisor,
    IDReceptor: anulacion.idDelReceptor,
    FechaEmisionDocumentoAnular: anulacion.emitidoEn,
    FechaHoraAnulacion: anulacion.anuladoEn,
    MotivoAnulacion: anulacion.motivo,
  });
  const sat = nodo('dte:SAT', {}, [nodo('dte:AnulacionDTE', { ID: 'DatosCertificados' }, [datos])]);
  const raiz = nodo('dte:GTAnulacionDocumento', { Version: '0.1' }, [sat]);
  comprobarEstructura(raiz, ANULACION);
  return escribirXml(raiz, { dte: ESPACIO_DE_LA_ANULACION });
}
