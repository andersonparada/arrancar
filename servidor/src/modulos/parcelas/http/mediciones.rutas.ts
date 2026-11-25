import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { MedicionesControlador } from './mediciones.controlador.js';
import {
  esquemaAnulacionDeMedicion,
  esquemaMedicion,
  esquemaParamsDeParcelaMedicion,
  esquemaParamsMedicion,
} from './mediciones.esquemas-http.js';

const etiquetas = ['Parcelas'];

/**
 * Las mediciones se ven con la ficha de la parcela (`parcelas.parcelas.ver`); aquí se registran y anulan. Su plano (PDF o
 * foto) se sube con `mediciones.crear`, con su límite de subidas por minuto, y se abre con `parcelas.ver`.
 */
export function rutasMediciones(controlador: MedicionesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/parcelas/parcelas/:parcelaId/mediciones', {
      schema: { tags: etiquetas, params: esquemaParamsDeParcelaMedicion, body: esquemaMedicion },
      preHandler: proteger({ permiso: 'parcelas.mediciones.crear' }),
      handler: controlador.registrar,
    });
    app.post('/parcelas/mediciones/:medicionId/anular', {
      schema: { tags: etiquetas, params: esquemaParamsMedicion, body: esquemaAnulacionDeMedicion },
      preHandler: proteger({ permiso: 'parcelas.mediciones.anular' }),
      handler: controlador.anular,
    });
    app.post('/parcelas/mediciones/:medicionId/archivo', {
      schema: { tags: etiquetas, params: esquemaParamsMedicion, consumes: ['multipart/form-data'] },
      preHandler: [proteger({ permiso: 'parcelas.mediciones.crear' }), limitarSubidas(app)],
      handler: controlador.subirPlano,
    });
    app.get('/parcelas/mediciones/:medicionId/archivo', {
      schema: { tags: etiquetas, params: esquemaParamsMedicion },
      preHandler: proteger({ permiso: 'parcelas.parcelas.ver' }),
      handler: controlador.abrirPlano,
    });
  };
}
