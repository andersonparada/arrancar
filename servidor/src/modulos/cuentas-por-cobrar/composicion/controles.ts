import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { GuardarControles } from '../aplicacion/casos-uso/controles/guardar-controles.js';
import { ObtenerControles } from '../aplicacion/casos-uso/controles/obtener-controles.js';
import { ControlesControlador } from '../http/controles.controlador.js';
import { rutasDeControles } from '../http/controles.rutas.js';
import { ControlesEnConfiguracion } from '../infraestructura/controles-en-configuracion.js';
import { CandadoDeFuncionesDrizzle } from '../infraestructura/persistencia/candado-de-funciones.drizzle.js';
import { guardiaDeFunciones, preparadorDeSegundaPersona } from './funciones.js';

const TEXTOS_AL_SUBIR_UN_TOPE = {
  requerida: 'Subir un tope necesita la autorización de otra persona con permiso para configurar los controles.',
  paraQue: 'subir un tope',
};

/** Raíz de composición de los controles: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLosControles() {
  const guardia = guardiaDeFunciones();
  const { auditoria } = dependenciasCompartidas();
  const permiso = 'cuentas-por-cobrar.controles.configurar';
  const dependencias = {
    guardia,
    auditoria,
    configuracion: new ControlesEnConfiguracion(),
    candado: new CandadoDeFuncionesDrizzle(),
    autorizacion: preparadorDeSegundaPersona(guardia, permiso, TEXTOS_AL_SUBIR_UN_TOPE),
  };
  return rutasDeControles(
    new ControlesControlador({
      obtener: new ObtenerControles(dependencias),
      guardar: new GuardarControles(dependencias),
    }),
  );
}
