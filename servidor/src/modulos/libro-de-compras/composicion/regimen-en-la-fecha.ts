import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/libro-de-compras.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ConsultarRegimenEnLaFecha } from '../aplicacion/casos-uso/datos-fiscales/consultar-regimen-en-la-fecha.js';
import { RepositorioDeDatosFiscalesDeEmpresaDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-fiscales-de-empresa.drizzle.js';

/**
 * Raíz de composición de la orden `libro-de-compras.regimen_en_la_fecha` (sin rutas): Multimoneda la llama para sugerir
 * el tratamiento fiscal del diferencial según el régimen de la empresa en la fecha.
 */
export function ordenDeRegimenEnLaFechaComponida(): FastifyPluginAsync {
  const consultar = new ConsultarRegimenEnLaFecha({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    datosFiscalesDeEmpresa: new RepositorioDeDatosFiscalesDeEmpresaDrizzle(),
  });
  mediador.atender('libro-de-compras', 'libro-de-compras.regimen_en_la_fecha', ({ fecha }, operador) =>
    consultar.ejecutar(operador, fecha),
  );
  return async () => {};
}
