import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { GuardarDatosPatronales } from '../aplicacion/casos-uso/datos-patronales/guardar-datos-patronales.js';
import { ObtenerDatosPatronales } from '../aplicacion/casos-uso/datos-patronales/obtener-datos-patronales.js';
import { DatosPatronalesControlador } from '../http/datos-patronales.controlador.js';
import { rutasDeDatosPatronales } from '../http/datos-patronales.rutas.js';
import { ConsultaDeTrabajadoresActivosDrizzle } from '../infraestructura/persistencia/consulta-de-trabajadores-activos.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';

/** Raíz de composición de los datos patronales: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeDatosPatronalesDeLaEmpresa() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const repositorio = new RepositorioDeDatosPatronalesDrizzle();
  const trabajadores = new ConsultaDeTrabajadoresActivosDrizzle();
  const casos = {
    obtener: new ObtenerDatosPatronales({ unidadDeTrabajo, repositorio, trabajadores }),
    guardar: new GuardarDatosPatronales({ unidadDeTrabajo, repositorio, auditoria, trabajadores }),
  };
  return rutasDeDatosPatronales(new DatosPatronalesControlador(casos));
}
