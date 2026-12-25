import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AvisoDeReservaDeIndemnizacion } from '../aplicacion/aviso-de-reserva-de-indemnizacion.js';
import { GuardarDatosPatronales } from '../aplicacion/casos-uso/datos-patronales/guardar-datos-patronales.js';
import { ObtenerDatosPatronales } from '../aplicacion/casos-uso/datos-patronales/obtener-datos-patronales.js';
import { DatosPatronalesControlador } from '../http/datos-patronales.controlador.js';
import { rutasDeDatosPatronales } from '../http/datos-patronales.rutas.js';
import { EleccionDeReservaEnConfiguracion } from '../infraestructura/eleccion-de-reserva-en-configuracion.js';
import { ConsultaDeTrabajadoresActivosDrizzle } from '../infraestructura/persistencia/consulta-de-trabajadores-activos.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import { RegimenesEnMediador } from '../infraestructura/regimenes-en-mediador.js';

/** Raíz de composición de los datos patronales: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeDatosPatronalesDeLaEmpresa() {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  const repositorio = new RepositorioDeDatosPatronalesDrizzle();
  const trabajadores = new ConsultaDeTrabajadoresActivosDrizzle();
  const reserva = new AvisoDeReservaDeIndemnizacion({
    eleccion: new EleccionDeReservaEnConfiguracion(),
    regimen: new RegimenesEnMediador(),
    reloj,
  });
  const casos = {
    obtener: new ObtenerDatosPatronales({ unidadDeTrabajo, repositorio, trabajadores, reserva }),
    guardar: new GuardarDatosPatronales({ unidadDeTrabajo, repositorio, auditoria, trabajadores, reserva }),
  };
  return rutasDeDatosPatronales(new DatosPatronalesControlador(casos));
}
