import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ResponderAContabilidadDeActivosFijos } from '../aplicacion/casos-uso/contabilidad/responder-a-contabilidad.js';
import { FechaDeInicioContableEnMediador } from '../infraestructura/fecha-de-inicio-contable-en-mediador.js';
import { ConsultasClasesDrizzle } from '../infraestructura/persistencia/consultas-clases.drizzle.js';
import { ConsultasDeReportesDrizzle } from '../infraestructura/persistencia/consultas-de-reportes.drizzle.js';
import { ConsultasParaContabilidadDrizzle } from '../infraestructura/persistencia/consultas-para-contabilidad.drizzle.js';
import { PuenteDeComprasDrizzle } from '../infraestructura/persistencia/puente-de-compras.drizzle.js';

/**
 * Raíz de composición de las respuestas a Contabilidad: las clases que se pueden enlazar, los saldos iniciales para la
 * apertura, la depreciación pendiente y las bases contable y fiscal de cada activo; sin rutas propias.
 */
export function respuestasAContabilidadComponidas(): FastifyPluginAsync {
  const responder = new ResponderAContabilidadDeActivosFijos({
    consultas: new ConsultasParaContabilidadDrizzle(),
    clases: new ConsultasClasesDrizzle(),
    reportes: new ConsultasDeReportesDrizzle(),
    puente: new PuenteDeComprasDrizzle(),
    carga: new CargaInicialEnMediador(),
    inicioContable: new FechaDeInicioContableEnMediador(),
  });
  mediador.responder('activos-fijos', 'contabilidad.llaves_de_enlace', (datos) => responder.llaves(datos));
  mediador.responder('activos-fijos', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    responder.saldos(operador, datos),
  );
  mediador.responder('activos-fijos', 'contabilidad.bases_fiscales_y_contables', (datos) => responder.bases(datos));
  return async () => {};
}
