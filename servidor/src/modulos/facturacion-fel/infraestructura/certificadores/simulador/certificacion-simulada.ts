import { createHash } from 'node:crypto';
import { escribirXml } from '../../../dominio/xml/escritor.js';
import { ESPACIOS_DE_NOMBRES } from '../../../dominio/xml/estructura.js';
import { nodo, type NodoXml } from '../../../dominio/xml/nodo.js';
import { LectorDeXmlConXmldom } from '../../xml/lector-de-xml.xmldom.js';

export interface CertificacionSimulada {
  autorizacion: string;
  serie: string;
  numero: string;
  xml: string;
}

/** La autorización sale de la referencia: repetir una referencia da siempre el mismo documento. */
function autorizacionDe(referencia: string) {
  const hex = createHash('sha256').update(referencia).digest('hex').toUpperCase();
  const partes = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)];
  return {
    autorizacion: partes.join('-'),
    serie: hex.slice(0, 8),
    numero: String(BigInt(`0x${hex.slice(8, 16)}`)),
  };
}

/** Reemplaza el primer nodo de ese nombre, en cualquier nivel. */
function cambiar(raiz: NodoXml, nombre: string, hacer: (viejo: NodoXml) => NodoXml): NodoXml {
  if (raiz.nombre === nombre) return hacer(raiz);
  return { ...raiz, hijos: raiz.hijos.map((hijo) => cambiar(hijo, nombre, hacer)) };
}

function bloque({ autorizacion, serie, numero }: Omit<CertificacionSimulada, 'xml'>): NodoXml {
  return nodo('dte:Certificacion', {}, [
    nodo('dte:NITCertificador', {}, 'CF'),
    nodo('dte:NombreCertificador', {}, 'SIMULADOR'),
    nodo('dte:NumeroAutorizacion', { Numero: numero, Serie: serie }, autorizacion),
    nodo('dte:FechaHoraCertificacion', {}, '2000-01-01T00:00:00-06:00'),
  ]);
}

/** Certifica de mentira: agrega el bloque firmado como «SIMULADOR». Con `alterar`, además cambia el gran total. */
export function certificarDeMentira(xml: string, referencia: string, alterar = false): CertificacionSimulada {
  const datos = autorizacionDe(referencia);
  const original = new LectorDeXmlConXmldom().leer(Buffer.from(xml));
  const firmado = cambiar(original, 'dte:DTE', (dte) => ({ ...dte, hijos: [...dte.hijos, bloque(datos)] }));
  const final = alterar ? cambiar(firmado, 'dte:GranTotal', (total) => ({ ...total, texto: '0.01' })) : firmado;
  return { ...datos, xml: escribirXml(final, ESPACIOS_DE_NOMBRES) };
}
