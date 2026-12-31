import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { RevisarMesDelImpuesto } from '../aplicacion/casos-uso/documentos/revisar-mes-del-impuesto.js';
import { RevisarFacturaPorEmitir } from '../aplicacion/casos-uso/documentos/revisar-factura-por-emitir.js';
import { ConfiguracionDeRetencionesEnConfiguracion } from '../infraestructura/configuracion-de-retenciones-en-configuracion.js';
import { RepositorioDeDatosFiscalesDeClienteDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-fiscales-de-cliente.drizzle.js';
import type { dependenciasDeDocumentos } from './documentos.js';

/** La venta con certificador pregunta al libro antes de vender (FEL-C3). */
export function atenderRevisionPorEmitir(dependencias: ReturnType<typeof dependenciasDeDocumentos>): void {
  const revisar = new RevisarFacturaPorEmitir({
    ...dependencias,
    datosFiscales: new RepositorioDeDatosFiscalesDeClienteDrizzle(),
    configuracionDeRetenciones: new ConfiguracionDeRetencionesEnConfiguracion(),
  });
  mediador.atender('libro-de-ventas', 'libro-de-ventas.revisar_factura_por_emitir', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  const delMes = new RevisarMesDelImpuesto(dependencias);
  mediador.atender('libro-de-ventas', 'libro-de-ventas.revisar_mes_del_impuesto', (datos, operador) =>
    delMes.ejecutar(operador, datos),
  );
}
