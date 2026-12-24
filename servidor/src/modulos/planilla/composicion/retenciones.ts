import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ListarRetencionesPorEntregar } from '../aplicacion/casos-uso/retenciones/listar-retenciones-por-entregar.js';
import { RetencionesControlador } from '../http/retenciones.controlador.js';
import { rutasDeRetenciones } from '../http/retenciones.rutas.js';
import { AprobacionesDeNotasEnMediador } from '../infraestructura/aprobaciones-de-notas-en-mediador.js';
import { LectorDeRetencionesDrizzle } from '../infraestructura/persistencia/retenciones.drizzle.js';
import { RetencionesEnConfiguracion } from '../infraestructura/retenciones-en-configuracion.js';

/** Raíz de composición de lo retenido para terceros. */
export function rutasDeRetencionesComponidas(): FastifyPluginAsyncZod {
  const compartidas = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    reloj: compartidas.reloj,
    lector: new LectorDeRetencionesDrizzle(),
    politicas: new RetencionesEnConfiguracion(),
    aprobaciones: new AprobacionesDeNotasEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
  };
  return rutasDeRetenciones(new RetencionesControlador({ listar: new ListarRetencionesPorEntregar(dependencias) }));
}
