import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { verificadorDeCredencial } from '../../core/identidad/contexto.js';
import { SolicitarAutorizacion } from '../aplicacion/casos-uso/autorizaciones/solicitar-autorizacion.js';
import { AutorizacionesControlador } from '../http/autorizaciones.controlador.js';
import { rutasAutorizaciones } from '../http/autorizaciones.rutas.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { ConsultasDeCajasDrizzle } from '../infraestructura/persistencia/consultas-de-cajas.drizzle.js';

/** Raíz de composición de las autorizaciones de una segunda persona en la caja. */
export function rutasDeAutorizaciones() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const solicitar = new SolicitarAutorizacion({
    unidadDeTrabajo,
    auditoria,
    permisosDeUsuario,
    verificador: verificadorDeCredencial,
    cajas: new ConsultasDeCajasDrizzle(),
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    autorizantes: new ConsultasDeAutorizantesDrizzle(),
    autorizaciones: new AutorizacionesDeCajaDrizzle(),
  });
  return rutasAutorizaciones(new AutorizacionesControlador({ solicitar }));
}
