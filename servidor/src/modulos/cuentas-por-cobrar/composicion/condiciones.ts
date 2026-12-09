import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { GuardarCondicionesDeCredito } from '../aplicacion/casos-uso/condiciones/guardar-condiciones-de-credito.js';
import { ObtenerCondicionesDeCredito } from '../aplicacion/casos-uso/condiciones/obtener-condiciones-de-credito.js';
import { CondicionesControlador } from '../http/condiciones.controlador.js';
import { rutasDeCondiciones } from '../http/condiciones.rutas.js';
import { CondicionesDeClientesDrizzle } from '../infraestructura/persistencia/condiciones-de-clientes.drizzle.js';
import { PlazoPorOmisionEnConfiguracion } from '../infraestructura/plazo-por-omision-en-configuracion.js';
import { guardiaDeFunciones } from './funciones.js';

/** Raíz de composición de las condiciones de crédito de los clientes (por empresa, VU-P9): ver y guardar. */
export function rutasDeCondicionesComponidas(): FastifyPluginAsync {
  const guardia = guardiaDeFunciones();
  const { auditoria } = dependenciasCompartidas();
  const condiciones = new CondicionesDeClientesDrizzle();
  const plazo = new PlazoPorOmisionEnConfiguracion();
  return rutasDeCondiciones(
    new CondicionesControlador({
      obtener: new ObtenerCondicionesDeCredito({ guardia, condiciones, plazo }),
      guardar: new GuardarCondicionesDeCredito({ guardia, condiciones, plazo, auditoria }),
    }),
  );
}
