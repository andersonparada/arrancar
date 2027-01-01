import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { ResponderVentasSinFactura } from '../aplicacion/casos-uso/contabilidad/responder-ventas-sin-factura.js';
import type { ConsultasDePendientesDeFactura } from '../aplicacion/puertos/puertos-de-pendientes-de-factura.js';
import { reportesDePendientesDeFactura } from '../aplicacion/reportes-de-ventas/pendientes-de-factura.js';
import { ContabilidadDeVentasEnMediador } from '../infraestructura/contabilidad-de-ventas-en-mediador.js';
import { FotoFiscalDeLaEmpresaDrizzle } from '../infraestructura/persistencia/foto-fiscal-de-la-empresa.drizzle.js';
import {
  facturadoDelMes,
  facturasDelDia,
} from '../infraestructura/persistencia/reportes-de-ventas/facturas-del-dia.consulta.js';
import { ventasSinFacturaHasta } from '../infraestructura/persistencia/reportes-de-ventas/pendientes-de-factura.consulta.js';
import { guardiaDeFunciones } from './funciones.js';

const consultas = (): ConsultasDePendientesDeFactura => {
  const foto = new FotoFiscalDeLaEmpresaDrizzle();
  return {
    ventas: ventasSinFacturaHasta,
    facturasDelDia,
    facturadoDelMes,
    regimenIva: async ({ empresaId }: Operador, hasta) => (await foto.de(empresaId, hasta)).regimenIva,
  };
};

const dependencias = () => ({ consultas: consultas(), contabilidad: new ContabilidadDeVentasEnMediador() });

export const definicionesDePendientesDeFactura = () => reportesDePendientesDeFactura(dependencias());

/** Lo que Contabilidad pregunta al cerrar un mes (`cuentas-por-cobrar.ventas_sin_factura_al_corte`). */
export function responderVentasSinFacturaAlCerrar(): void {
  const responder = new ResponderVentasSinFactura({
    ...dependencias(),
    guardia: guardiaDeFunciones(),
    modulos: new ModulosActivosDeLaCuentaEnRegistro(),
  });
  mediador.responder('cuentas-por-cobrar', 'cuentas-por-cobrar.ventas_sin_factura_al_corte', (datos, operador) =>
    responder.ejecutar(operador, datos),
  );
}
