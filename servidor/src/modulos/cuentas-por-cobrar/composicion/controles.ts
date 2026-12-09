import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { GuardarControles } from '../aplicacion/casos-uso/controles/guardar-controles.js';
import { ObtenerControles } from '../aplicacion/casos-uso/controles/obtener-controles.js';
import { ControlesControlador } from '../http/controles.controlador.js';
import { rutasDeControles } from '../http/controles.rutas.js';
import { ControlesEnConfiguracion } from '../infraestructura/controles-en-configuracion.js';
import { guardiaDeFunciones } from './funciones.js';

/** Raíz de composición de los controles: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLosControles() {
  const guardia = guardiaDeFunciones();
  const { auditoria } = dependenciasCompartidas();
  const dependencias = { guardia, auditoria, configuracion: new ControlesEnConfiguracion() };
  return rutasDeControles(
    new ControlesControlador({
      obtener: new ObtenerControles(dependencias),
      guardar: new GuardarControles(dependencias),
    }),
  );
}
