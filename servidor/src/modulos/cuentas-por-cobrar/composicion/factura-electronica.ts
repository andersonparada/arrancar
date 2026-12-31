import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { LectorDeFacturaElectronica } from '../aplicacion/apoyo/ventas/certificador/lector-de-factura-electronica.js';
import { RECURSO_DE_NOTAS_DE_VENTA } from '../aplicacion/apoyo/notas-de-venta/dependencias.js';
import { RECURSO_DE_LA_NOTA } from '../aplicacion/apoyo/devoluciones-de-venta/certificada/dependencias.js';
import { RECURSO_DE_LA_SOLICITUD } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import {
  ConsultarFacturaElectronica,
  DescargarFacturaElectronica,
} from '../aplicacion/casos-uso/factura-electronica/consultar-factura-electronica.js';
import { DescargarNotaDeDevolucion } from '../aplicacion/casos-uso/factura-electronica/descargar-nota-de-devolucion.js';
import { ListarEscenariosDeExencion } from '../aplicacion/casos-uso/factura-electronica/listar-escenarios-de-exencion.js';
import { EscenariosDeExencionEnMediador } from '../infraestructura/facturas-de-ventas-en-mediador.js';
import { rutasFacturaElectronica } from '../http/factura-electronica.rutas.js';
import { AjustesDeFacturasEnConfiguracion } from '../infraestructura/ajustes-de-facturas-en-configuracion.js';
import {
  FacturasDeVentasEnMediador,
  SolicitudesDeNotasEnMediador,
} from '../infraestructura/facturas-de-ventas-en-mediador.js';
import { ModulosDeLaCertificacionEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { VentasConCertificadorLeidasDrizzle } from '../infraestructura/persistencia/ventas-con-certificador-leidas.drizzle.js';
import { NotasDeVentaDrizzle } from '../infraestructura/persistencia/notas-de-venta.drizzle.js';
import { TramitesFelDrizzle } from '../infraestructura/persistencia/tramites-fel.drizzle.js';
import { consultarAnulacionesPasadas } from './aviso-de-anulaciones.js';
import { guardiaDeFunciones } from './funciones.js';

export function lectorDeFacturaElectronica(): LectorDeFacturaElectronica {
  return new LectorDeFacturaElectronica({
    modulos: new ModulosDeLaCertificacionEnRegistro(),
    ventas: new VentasConCertificadorLeidasDrizzle(),
    facturas: new FacturasDeVentasEnMediador(),
    ajustes: new AjustesDeFacturasEnConfiguracion(),
    reloj: dependenciasCompartidas().reloj,
    tramites: new TramitesFelDrizzle(),
    notas: new SolicitudesDeNotasEnMediador(),
    notasDeVenta: new NotasDeVentaDrizzle(),
  });
}

/** La bandeja de facturas nombra las ventas que quien mira ve. */
export function responderDocumentosDeLaBandeja(): void {
  const ventas = new VentasConCertificadorLeidasDrizzle();
  mediador.responder(
    'cuentas-por-cobrar',
    'facturacion-fel.describir_documentos',
    async ({ recurso, documentoIds }) => {
      if (recurso === RECURSO_DE_LA_NOTA) return ventas.referenciasDeNotas(documentoIds);
      if (recurso === RECURSO_DE_NOTAS_DE_VENTA) return ventas.referenciasDeNotasDeVenta(documentoIds);
      return recurso === RECURSO_DE_LA_SOLICITUD ? ventas.referencias(documentoIds) : null;
    },
  );
}

export function rutasDeFacturaElectronica() {
  const dependencias = {
    guardia: guardiaDeFunciones(),
    ventas: new VentasConCertificadorLeidasDrizzle(),
    lector: lectorDeFacturaElectronica(),
    facturas: new FacturasDeVentasEnMediador(),
  };
  return rutasFacturaElectronica({
    consultar: new ConsultarFacturaElectronica(dependencias),
    anulacionesPasadas: consultarAnulacionesPasadas(),
    descargar: new DescargarFacturaElectronica(dependencias),
    descargarNota: new DescargarNotaDeDevolucion({
      ...{ guardia: dependencias.guardia, ventas: dependencias.ventas },
      tramites: new TramitesFelDrizzle(),
      notas: new SolicitudesDeNotasEnMediador(),
    }),
    exenciones: new ListarEscenariosDeExencion({
      guardia: dependencias.guardia,
      escenarios: new EscenariosDeExencionEnMediador(),
    }),
  });
}
