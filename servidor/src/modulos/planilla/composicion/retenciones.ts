import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AnularPagoDeRetencion } from '../aplicacion/casos-uso/retenciones/anular-pago-de-retencion.js';
import { AnotarComprobante } from '../aplicacion/casos-uso/retenciones/anotar-comprobante.js';
import type { DependenciasDeRetenciones } from '../aplicacion/casos-uso/retenciones/dependencias-de-retenciones.js';
import { VerDestinoDelPago } from '../aplicacion/casos-uso/retenciones/ver-destino-del-pago.js';
import { ListarPagosDeRetenciones } from '../aplicacion/casos-uso/retenciones/listar-pagos-de-retenciones.js';
import { ListarRetencionesPorEntregar } from '../aplicacion/casos-uso/retenciones/listar-retenciones-por-entregar.js';
import { ObtenerPagoDeRetencion } from '../aplicacion/casos-uso/retenciones/obtener-pago-de-retencion.js';
import { PagarRetencion } from '../aplicacion/casos-uso/retenciones/pagar-retencion.js';
import { RetencionesControlador } from '../http/retenciones.controlador.js';
import { rutasDeRetenciones } from '../http/retenciones.rutas.js';
import { AprobacionesDeNotasEnMediador } from '../infraestructura/aprobaciones-de-notas-en-mediador.js';
import { OrdenesABancosEnMediador } from '../infraestructura/ordenes-a-bancos-en-mediador.js';
import { PagosDeRetencionesDrizzle } from '../infraestructura/persistencia/pagos-de-retenciones.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { LectorDeRetencionesDrizzle } from '../infraestructura/persistencia/retenciones.drizzle.js';
import { SenalesDelPagoDrizzle } from '../infraestructura/persistencia/senales-del-pago.drizzle.js';
import { RetencionesEnConfiguracion } from '../infraestructura/retenciones-en-configuracion.js';

function dependenciasDeRetenciones(): DependenciasDeRetenciones {
  const compartidas = dependenciasCompartidas();
  const modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    eventos: compartidas.publicadorDeEventos,
    correlativos: compartidas.correlativos,
    lector: new LectorDeRetencionesDrizzle(),
    politicas: new RetencionesEnConfiguracion(),
    aprobaciones: new AprobacionesDeNotasEnMediador(modulosActivos),
    pagos: new PagosDeRetencionesDrizzle(),
    bancos: new OrdenesABancosEnMediador(modulosActivos),
    periodos: new PeriodosContablesEnMediador(),
    operaciones: new RegistroDeOperacionesDrizzle(),
    planillas: new RepositorioDePlanillasDrizzle(),
  };
}

/** Raíz de composición de lo retenido para terceros. */
export function rutasDeRetencionesComponidas(): FastifyPluginAsyncZod {
  const dependencias = dependenciasDeRetenciones();
  return rutasDeRetenciones(
    new RetencionesControlador({
      listar: new ListarRetencionesPorEntregar(dependencias),
      pagar: new PagarRetencion(dependencias),
      pagos: new ListarPagosDeRetenciones(dependencias),
      destino: new VerDestinoDelPago(dependencias),
      obtener: new ObtenerPagoDeRetencion(dependencias, new SenalesDelPagoDrizzle()),
      comprobante: new AnotarComprobante(dependencias),
      anular: new AnularPagoDeRetencion(dependencias),
    }),
  );
}
