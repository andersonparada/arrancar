import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import '../../core/contratos/empresas.contratos.js';
import { ResponderFechaDeInicio } from '../aplicacion/casos-uso/inicio/responder-fecha-de-inicio.js';
import { ValidarFechaDeInicioEnContabilidad } from '../aplicacion/casos-uso/inicio/validar-fecha-de-inicio-en-contabilidad.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';

/**
 * Raíz de composición de la fecha de inicio: responde a Cultivos y Activos fijos desde cuándo lleva la empresa su
 * contabilidad (`contabilidad.fecha_de_inicio`) y revisa, antes que los demás módulos, el cambio de la fecha de la
 * empresa (`empresas.fecha_de_inicio_por_cambiar`); sin rutas propias.
 */
export function respuestaDeFechaDeInicio(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const inicios = new RepositorioIniciosDrizzle();
  const responder = new ResponderFechaDeInicio({ unidadDeTrabajo, inicios });
  const validar = new ValidarFechaDeInicioEnContabilidad({ unidadDeTrabajo, inicios });
  mediador.responder('contabilidad', 'contabilidad.fecha_de_inicio', (_datos, operador) =>
    responder.ejecutar(operador),
  );
  mediador.escucharPrimero('contabilidad', 'empresas.fecha_de_inicio_por_cambiar', (aviso, operador) =>
    validar.ejecutar(operador, aviso),
  );
  return async () => {};
}
