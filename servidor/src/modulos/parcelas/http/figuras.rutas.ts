import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { esquemaParamsDeParcelaDibujo } from './dibujos.esquemas-http.js';
import type { FigurasControlador } from './figuras.controlador.js';
import { tambienPorMinuto } from './limite-por-usuario.js';

const etiquetas = ['Parcelas'];
const ARCHIVOS_POR_MINUTO = 10;

/** Ninguna de estas rutas guarda: el dibujo elegido va después por la de registrar, con las mismas reglas. */
export function rutasFiguras(controlador: FigurasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const dibujar = proteger({ permiso: 'parcelas.dibujos.crear' });
    app.post('/parcelas/parcelas/:parcelaId/dibujos/leer', {
      schema: { tags: etiquetas, consumes: ['multipart/form-data'], params: esquemaParamsDeParcelaDibujo },
      preHandler: [dibujar, limitarSubidas(app), tambienPorMinuto(app, ARCHIVOS_POR_MINUTO, 'leer-kml')],
      handler: controlador.leerKml,
    });
  };
}
