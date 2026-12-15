import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PoliticaDeReinicioAnualEnConfiguracion } from '../../core/compartido/infraestructura/politica-de-reinicio-anual.configuracion.js';
import { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import type { DependenciasDeVentas } from '../aplicacion/apoyo/ventas/dependencias-de-ventas.js';
import { ObtenerVenta } from '../aplicacion/casos-uso/ventas/obtener-venta.js';
import { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import { VentasControlador } from '../http/ventas.controlador.js';
import { rutasVentas } from '../http/ventas.rutas.js';
import { AvisosDeVentaEnMediador } from '../infraestructura/avisos-de-venta-en-mediador.js';
import { ControlesEnConfiguracion } from '../infraestructura/controles-en-configuracion.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { ConsultasDeVentasDrizzle } from '../infraestructura/persistencia/consultas-de-ventas.drizzle.js';
import { ConsultasParaVenderDrizzle } from '../infraestructura/persistencia/consultas-para-vender.drizzle.js';
import { NumeracionesParaVenderDrizzle } from '../infraestructura/persistencia/numeraciones-para-vender.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { RepositorioDeCajasDrizzle } from '../infraestructura/persistencia/repositorio-de-cajas.drizzle.js';
import { RepositorioDeVentasDrizzle } from '../infraestructura/persistencia/repositorio-de-ventas.drizzle.js';
import { RepositorioFormasDrizzle } from '../infraestructura/persistencia/repositorio-formas.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

function dependenciasDeVentas(): DependenciasDeVentas {
  const guardia = guardiaDeFunciones();
  const { auditoria, publicadorDeEventos, reloj, correlativos } = dependenciasCompartidas();
  return {
    guardia,
    auditoria,
    publicadorDeEventos,
    reloj,
    ahora: () => new Date(),
    correlativos,
    reinicioAnual: new PoliticaDeReinicioAnualEnConfiguracion(),
    permisosDeUsuario,
    controles: new ControlesEnConfiguracion(),
    cajas: new RepositorioDeCajasDrizzle(),
    formas: new RepositorioFormasDrizzle(),
    ventas: new RepositorioDeVentasDrizzle(),
    consultas: new ConsultasDeVentasDrizzle(),
    paraVender: new ConsultasParaVenderDrizzle(),
    numeraciones: new NumeracionesParaVenderDrizzle(),
    autorizaciones: new AutorizacionesDeCajaDrizzle(),
    autorizantes: new ConsultasDeAutorizantesDrizzle(),
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    avisos: new AvisosDeVentaEnMediador(),
  };
}

/** Raíz de composición de las ventas de contado de control. */
export function rutasDeVentas() {
  const dependencias = dependenciasDeVentas();
  const casos = {
    registrar: new RegistrarVenta(dependencias),
    anular: new AnularVenta(dependencias),
    obtener: new ObtenerVenta(dependencias),
  };
  return rutasVentas(new VentasControlador(casos));
}
