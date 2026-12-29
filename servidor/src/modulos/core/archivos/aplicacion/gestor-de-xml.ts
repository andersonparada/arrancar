import { buffer } from 'node:stream/consumers';
import type { Almacenamiento } from '../../compartido/aplicacion/almacenamiento.js';
import type { ArchivosXml, XmlGuardado, XmlPorGuardar } from '../../compartido/aplicacion/archivos-xml.js';
import { RecursoNoEncontrado } from '../../compartido/aplicacion/errores.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import type { TareasDeLaTransaccion } from '../../compartido/aplicacion/tareas-de-la-transaccion.js';
import { filtrarXml } from '../../compartido/dominio/xml/filtro-de-xml.js';
import { RutasDeArchivo } from '../dominio/rutas-de-archivo.js';
import { sha256 } from './preparador-de-documentos.js';
import type { NuevoArchivo, RepositorioArchivos } from './puertos/repositorio-archivos.js';

export const MIME_DE_XML = 'application/xml';

interface Dependencias {
  repositorio: RepositorioArchivos;
  almacenamiento: Almacenamiento;
  tareas: TareasDeLaTransaccion;
}

function aNuevoArchivo(operador: Operador, xml: XmlPorGuardar, ruta: string): NuevoArchivo {
  const huella = sha256(xml.contenido);
  return {
    empresaId: operador.empresaId,
    clase: 'xml',
    rutaOriginal: ruta,
    rutaMiniatura: null,
    tipoMime: MIME_DE_XML,
    tamanoBytes: xml.contenido.length,
    ancho: null,
    alto: null,
    sha256: huella,
    sha256Recibido: huella,
    paginas: null,
    recursoDueno: xml.recursoDueno,
    nombreOriginal: xml.nombre,
    subidoPor: operador.usuarioId,
  };
}

/** Guarda los XML tal como llegaron (un XML firmado no se puede reescribir), después del filtro previo. */
export class GestorDeXml implements ArchivosXml {
  constructor(private readonly dependencias: Dependencias) {}

  async guardar(operador: Operador, xml: XmlPorGuardar): Promise<XmlGuardado> {
    filtrarXml(xml.contenido);
    const { almacenamiento, repositorio, tareas } = this.dependencias;
    const ruta = RutasDeArchivo.deDocumento(operador.empresaId, new Date(), `${crypto.randomUUID()}.xml`).original;
    const borrar = () => almacenamiento.eliminar(ruta);
    tareas.siSeDeshace(borrar, ruta);
    try {
      await almacenamiento.guardar(ruta, xml.contenido);
      const { id, tamanoBytes, sha256: huella } = await repositorio.guardar(aNuevoArchivo(operador, xml, ruta));
      return { id, tamanoBytes, sha256: huella! };
    } catch (error) {
      await borrar().catch(() => undefined);
      throw error;
    }
  }

  async leer(archivoId: string, recursoDueno: string): Promise<Buffer> {
    const { repositorio, almacenamiento } = this.dependencias;
    const archivo = await repositorio.buscarXml(archivoId, recursoDueno);
    if (!archivo) throw new RecursoNoEncontrado('El archivo');
    try {
      return await buffer(await almacenamiento.leer(archivo.rutaOriginal));
    } catch {
      throw new RecursoNoEncontrado('El archivo');
    }
  }
}
