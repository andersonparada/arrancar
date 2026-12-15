import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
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

/**
 * Registra las tres rutas de los documentos de respaldo de un dueño: listar, agregar y quitar. Cada dueño pide su propio
 * permiso (el del registro que respalda), nunca uno genérico. El archivo llega con GAN-AR.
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
}
