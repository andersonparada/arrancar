import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CambiarMarco } from '../aplicacion/casos-uso/marcos/cambiar-marco.js';
import type { DependenciasDeMarcos } from '../aplicacion/casos-uso/marcos/dependencias-de-marcos.js';
import { ListarMarcos } from '../aplicacion/casos-uso/marcos/listar-marcos.js';
import { MarcosControlador } from '../http/marcos.controlador.js';
import { rutasMarcos } from '../http/marcos.rutas.js';
import { ConfiguracionDeMarcoEnConfiguracion } from '../infraestructura/configuracion-de-marco-en-configuracion.js';
import { RepositorioDeMarcosDrizzle } from '../infraestructura/persistencia/repositorio-de-marcos.drizzle.js';

/** Lo que usan los casos de uso de los marcos; los estados financieros leen el marco con las mismas piezas. */
export function dependenciasDeMarcos(): DependenciasDeMarcos {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    repositorio: new RepositorioDeMarcosDrizzle(),
    configuracion: new ConfiguracionDeMarcoEnConfiguracion(),
  };
}

/** Raíz de composición de los marcos contables. */
export function rutasDeMarcos() {
  const dependencias = dependenciasDeMarcos();
  return rutasMarcos(
    new MarcosControlador({ listar: new ListarMarcos(dependencias), cambiar: new CambiarMarco(dependencias) }),
  );
}
