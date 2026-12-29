import type { FastifyPluginAsync } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { AporteDeDinero, ConsultaDeDinero } from '../../core/contratos/presupuestos-dinero.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { anticiposSinAplicar } from '../infraestructura/persistencia/anticipos-para-dinero.drizzle.js';
import { ALCANCE_DE_CAJAS } from '../infraestructura/persistencia/alcance-de-cajas.js';
import { ConsultasDeReportesDeCarteraDrizzle } from '../infraestructura/persistencia/consultas-de-reportes-de-cartera.drizzle.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { cobrosPendientes, ventasDeControl } from '../infraestructura/persistencia/pagos-para-dinero.drizzle.js';

async function aporte({ hoy, desde }: ConsultaDeDinero, operador: Operador): Promise<AporteDeDinero> {
  const activos = await new ModulosActivosDeLaCuentaEnRegistro().activosPara(operador.cuentaId);
  const { documentos, recibos } = await new ConsultasDeReportesDeCarteraDrizzle().carteraAl(hoy);
  const { efectivoCentavos, chequesCentavos } = await new DineroGuardadoDrizzle().saldosAl(hoy);
  return {
    titulo: 'Ventas y cobros',
    permisoDeDetalle: 'cuentas-por-cobrar.documentos.ver',
    saldos: [{ nombre: 'Dinero guardado sin depositar', centavos: efectivoCentavos + chequesCentavos }],
    pagos: await cobrosPendientes(documentos),
    hechos: await ventasDeControl(desde),
    directos: await anticiposSinAplicar(recibos, activos.has('libro-de-ventas')),
    // Las ventas de una caja que no se ve no salen: lo previsto de ingresos se da por cumplido de menos.
    incompleto: !operador.recursosAlcanceTotal?.includes(ALCANCE_DE_CAJAS.recurso),
  };
}

/** Ventas y cobros dice a «Dinero por mes» el dinero guardado, lo que le deben y sus ventas de control; sin rutas. */
export function respuestaDeDineroDeVentasYCobros(): FastifyPluginAsync {
  mediador.responder('cuentas-por-cobrar', 'presupuestos.dinero', aporte);
  return async () => {};
}
