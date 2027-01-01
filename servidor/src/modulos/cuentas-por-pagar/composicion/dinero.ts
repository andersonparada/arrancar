import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/presupuestos-dinero.contratos.js';
import '../../core/contratos/presupuestos-pedido.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { plazosDeProveedores } from '../infraestructura/persistencia/plazos-de-proveedores.drizzle.js';
import { pagosPendientesDeProveedores } from '../infraestructura/persistencia/pagos-para-dinero.drizzle.js';

/** Cuentas por pagar dice a «Dinero por mes» lo que se debe y cuándo vence; sin rutas propias. */
export function respuestaDeDineroDeCuentasPorPagar(): FastifyPluginAsync {
  const cargaInicial = new CargaInicialEnMediador();
  mediador.responder('cuentas-por-pagar', 'presupuestos.dinero', async ({ hoy }, operador) => {
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const { empresaId } = operador;
    return {
      titulo: 'Cuentas por pagar',
      permisoDeDetalle: 'cuentas-por-pagar.documentos.ver',
      pagos: await pagosPendientesDeProveedores({ empresaId, corte: hoy, fechaDeInicio }),
    };
  });
  mediador.responder('cuentas-por-pagar', 'presupuestos.plazos_de_proveedores', async ({ proveedorIds }) => ({
    dias: await plazosDeProveedores(proveedorIds),
  }));
  return async () => {};
}
