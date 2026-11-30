import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ObtenerCatalogos } from '../aplicacion/casos-uso/catalogos/obtener-catalogos.js';
import type { ObtenerCatalogosDeContratos } from '../aplicacion/casos-uso/catalogos/obtener-catalogos-de-contratos.js';
import type { ObtenerLocalidadesDeReportes } from '../aplicacion/casos-uso/catalogos/obtener-localidades-de-reportes.js';

/** Quien registra o edita una parcela necesita elegir su localidad y los inmuebles que abarca. */
const PERMISOS_QUE_ELIGEN = ['parcelas.parcelas.crear', 'parcelas.parcelas.editar'];
/** Quien registra o edita un contrato necesita elegir su localidad y su contraparte. */
const PERMISOS_QUE_ELIGEN_EN_CONTRATOS = ['parcelas.contratos.crear', 'parcelas.contratos.editar'];

const quienElige = (permisosQueEligen: string[]) =>
  async function (solicitud: FastifyRequest): Promise<void> {
    const permisos = solicitud.contexto?.permisos;
    if (!permisosQueEligen.some((permiso) => permisos?.has(permiso))) throw new AccesoDenegado();
  };

/**
 * `GET /parcelas/catalogos`: las localidades, los inmuebles y los tipos de parcela del formulario de parcelas, sin pedir los permisos de
 * Empresas. Pide ver las parcelas y poder crearlas o editarlas.
 *
 * `GET /parcelas/contratos/catalogos`: las localidades y los terceros del formulario de contratos; pide ver contratos y
 * poder crearlos o editarlos.
 */
export function rutasDeCatalogos(
  obtener: ObtenerCatalogos,
  obtenerDeContratos: ObtenerCatalogosDeContratos,
  localidadesDeReportes: ObtenerLocalidadesDeReportes,
): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/parcelas/catalogos', {
      schema: { tags: ['Parcelas'] },
      preHandler: [proteger({ permiso: 'parcelas.parcelas.ver' }), quienElige(PERMISOS_QUE_ELIGEN)],
      handler: (solicitud) => obtener.ejecutar(operadorDe(solicitud)),
    });
    app.get('/parcelas/contratos/catalogos', {
      schema: { tags: ['Parcelas'] },
      preHandler: [proteger({ permiso: 'parcelas.contratos.ver' }), quienElige(PERMISOS_QUE_ELIGEN_EN_CONTRATOS)],
      handler: (solicitud) => obtenerDeContratos.ejecutar(operadorDe(solicitud)),
    });
    // Los filtros de los reportes solo necesitan las localidades: basta poder ver los reportes.
    app.get('/parcelas/catalogos/localidades', {
      schema: { tags: ['Parcelas'] },
      preHandler: proteger({ permiso: 'parcelas.reportes.ver' }),
      handler: (solicitud) => localidadesDeReportes.ejecutar(operadorDe(solicitud)),
    });
  };
}
