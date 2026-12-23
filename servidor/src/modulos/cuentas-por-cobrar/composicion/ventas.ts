import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PoliticaDeReinicioAnualEnConfiguracion } from '../../core/compartido/infraestructura/politica-de-reinicio-anual.configuracion.js';
import { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import type { DependenciasDeVentas } from '../aplicacion/apoyo/ventas/dependencias-de-ventas.js';
import { ObtenerExistenciasDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-existencias-del-mostrador.js';
import { ControlDeExistenciasDrizzle } from '../infraestructura/persistencia/control-de-existencias.drizzle.js';
import { ObtenerVenta } from '../aplicacion/casos-uso/ventas/obtener-venta.js';
import { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import { SubirSoporteDeMerma } from '../aplicacion/casos-uso/ventas/subir-soporte-de-merma.js';
import { VentasControlador } from '../http/ventas.controlador.js';
import { rutasVentas } from '../http/ventas.rutas.js';
import { AvisosDeVentaEnMediador } from '../infraestructura/avisos-de-venta-en-mediador.js';
import { OrdenesDeReclasificacionEnMediador } from '../infraestructura/ordenes-de-reclasificacion-en-mediador.js';
import { OrdenesDeVentaEnMediador } from '../infraestructura/ordenes-de-venta-en-mediador.js';
import { LecturasDeInventariosDrizzle } from '../infraestructura/persistencia/lecturas-de-inventarios.drizzle.js';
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

const dependenciasHaciaOtrosModulos = () => ({
  avisos: new AvisosDeVentaEnMediador(),
  ordenes: new OrdenesDeVentaEnMediador(dependenciasCompartidas().unidadDeTrabajo),
  inventarios: new LecturasDeInventariosDrizzle(),
  reclasificacion: new OrdenesDeReclasificacionEnMediador(),
});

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
    ...dependenciasHaciaOtrosModulos(),
  };
}

/** Raíz de composición de las ventas de contado de control. */
export function rutasDeVentas() {
  const dependencias = dependenciasDeVentas();
  const casos = {
    registrar: new RegistrarVenta(dependencias),
    anular: new AnularVenta(dependencias),
    obtener: new ObtenerVenta(dependencias),
    existencias: new ObtenerExistenciasDelMostrador({ ...dependencias, control: new ControlDeExistenciasDrizzle() }),
    subirSoporte: new SubirSoporteDeMerma({
      guardia: dependencias.guardia,
      documentos: dependenciasCompartidas().documentos,
    }),
  };
  return rutasVentas(new VentasControlador(casos));
}
