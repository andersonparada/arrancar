import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ConfirmarVentasSinFactura } from '../aplicacion/casos-uso/ventas-sin-factura/confirmar-ventas-sin-factura.js';
import { ListarVentasSinFactura } from '../aplicacion/casos-uso/ventas-sin-factura/listar-ventas-sin-factura.js';
import { ResponderAvisosDeFacturacion } from '../aplicacion/casos-uso/ventas-sin-factura/responder-avisos-de-facturacion.js';
import { rutasVentasSinFactura } from '../http/ventas-sin-factura.rutas.js';
import { guardiaDeFunciones } from './funciones.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { AjustesSinFacturaDrizzle } from '../infraestructura/persistencia/ajustes-sin-factura.drizzle.js';

export function rutasDeVentasSinFactura() {
  const { publicadorDeEventos, reloj } = dependenciasCompartidas();
  const dependencias = {
    ...{ publicadorDeEventos, reloj },
    guardia: guardiaDeFunciones(),
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    ajustes: new AjustesSinFacturaDrizzle(),
  };
  const avisos = new ResponderAvisosDeFacturacion(dependencias);
  mediador.responder('cuentas-por-cobrar', 'libro-de-compras.cifras_para_la_declaracion', (datos, operador) =>
    avisos.ejecutar(operador, datos),
  );
  return rutasVentasSinFactura({
    listar: new ListarVentasSinFactura(dependencias),
    confirmar: new ConfirmarVentasSinFactura(dependencias),
  });
}
