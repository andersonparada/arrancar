import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { GuardarControles } from '../aplicacion/casos-uso/controles/guardar-controles.js';
import { ObtenerControles } from '../aplicacion/casos-uso/controles/obtener-controles.js';
import { ControlesControlador } from '../http/controles.controlador.js';
import { rutasDeControles } from '../http/controles.rutas.js';
import { ControlesEnConfiguracion } from '../infraestructura/controles-en-configuracion.js';

/** Raíz de composición de los controles: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLosControles() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const dependencias = { unidadDeTrabajo, auditoria, configuracion: new ControlesEnConfiguracion() };
  return rutasDeControles(
    new ControlesControlador({
      obtener: new ObtenerControles(dependencias),
      guardar: new GuardarControles(dependencias),
    }),
  );
}
