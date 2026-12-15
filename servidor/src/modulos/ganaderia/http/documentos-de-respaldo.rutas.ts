import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DuenoDeDocumento } from '../dominio/documento-de-respaldo.js';
import { esquemaDocumentoDeRespaldo } from './bajas.esquemas-http.js';
import type { DocumentosDeRespaldoControlador } from './documentos-de-respaldo.controlador.js';

type App = Parameters<FastifyPluginAsyncZod>[0];

/** Dónde cuelgan los documentos de un dueño y qué permisos piden: ver para leer, el de escritura para agregar y quitar. */
export interface RutaDeDocumentos {
  ruta: string;
  tipo: DuenoDeDocumento['tipo'];
  ver: string;
  escribir: string;
}

/** El archivo (PDF o foto) del documento: subir con el permiso de escritura y su límite por minuto, abrir con el de ver. */
function rutasDelArchivo(app: App, controlador: DocumentosDeRespaldoControlador, datos: RutaDeDocumentos) {
  const { ruta, tipo, ver, escribir } = datos;
  const params = z.object({ [`${tipo}Id`]: z.uuid(), documentoId: z.uuid() });
  const archivo = `${ruta}/documentos/:documentoId/archivo`;
  app.post(archivo, {
    schema: { tags: ['Ganadería'], params, consumes: ['multipart/form-data'] },
    preHandler: [proteger({ permiso: escribir }), limitarSubidas(app)],
    handler: controlador.subirArchivo(tipo),
  });
  app.get(archivo, {
    schema: { tags: ['Ganadería'], params },
    preHandler: proteger({ permiso: ver }),
    handler: controlador.abrirArchivo(tipo),
  });
}

/**
 * Registra las rutas de los documentos de respaldo de un dueño: listar, agregar, quitar y su archivo. Cada dueño pide su propio
 * permiso (el del registro que respalda), nunca uno genérico. El archivo (PDF o foto) se sube y se abre por
 * `…/documentos/:documentoId/archivo`: subir con el permiso de escritura y su límite por minuto, abrir con el de ver.
 */
export function rutasDeDocumentosDe(app: App, controlador: DocumentosDeRespaldoControlador, datos: RutaDeDocumentos) {
  const { ruta, tipo, ver, escribir } = datos;
  const params = z.object({ [`${tipo}Id`]: z.uuid() });
  const paramsConDocumento = z.object({ [`${tipo}Id`]: z.uuid(), documentoId: z.uuid() });
  const etiquetas = ['Ganadería'];
  app.get(`${ruta}/documentos`, {
    schema: { tags: etiquetas, params },
    preHandler: proteger({ permiso: ver }),
    handler: controlador.listar(tipo),
  });
  app.post(`${ruta}/documentos`, {
    schema: { tags: etiquetas, params, body: esquemaDocumentoDeRespaldo },
    preHandler: proteger({ permiso: escribir }),
    handler: controlador.agregar(tipo),
  });
  app.delete(`${ruta}/documentos/:documentoId`, {
    schema: { tags: etiquetas, params: paramsConDocumento },
    preHandler: proteger({ permiso: escribir }),
    handler: controlador.quitar(tipo),
  });
  rutasDelArchivo(app, controlador, datos);
}
