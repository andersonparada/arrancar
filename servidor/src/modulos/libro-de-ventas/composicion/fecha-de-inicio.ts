import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/empresas.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ValidarFechaDeInicio } from '../aplicacion/casos-uso/fecha-de-inicio/validar-fecha-de-inicio.js';
import { RegistrosPorFechaDeInicioDrizzle } from '../infraestructura/persistencia/registros-por-fecha-de-inicio.drizzle.js';

/** Raíz de composición del cambio de la fecha de inicio: escucha el aviso de Empresas (sin rutas propias). */
export function escuchasDeFechaDeInicioComponidas(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const registros = new RegistrosPorFechaDeInicioDrizzle();
  const validar = new ValidarFechaDeInicio({ unidadDeTrabajo, registros });
  mediador.escuchar('libro-de-ventas', 'empresas.fecha_de_inicio_por_cambiar', (aviso, operador) =>
    validar.ejecutar(operador, aviso),
  );
  return async () => {};
}
