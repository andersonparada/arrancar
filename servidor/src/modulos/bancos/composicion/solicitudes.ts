import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { SolicitarMovimiento } from '../aplicacion/casos-uso/solicitudes/solicitar-movimiento.js';
import { ConceptosDeMovimientos } from '../aplicacion/conceptos-de-movimientos.js';
import { SolicitudesControlador } from '../http/solicitudes.controlador.js';
import { rutasSolicitudes } from '../http/solicitudes.rutas.js';
import { ConsultasMovimientosDrizzle } from '../infraestructura/persistencia/consultas-movimientos.drizzle.js';
import { RepositorioChequerasDrizzle } from '../infraestructura/persistencia/repositorio-chequeras.drizzle.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { RepositorioDeSolicitudesDrizzle } from '../infraestructura/persistencia/repositorio-de-solicitudes.drizzle.js';
import { puertaDeAprobacion } from './aprobaciones.js';
import { piezasDeOrigen } from './piezas-de-origen.js';
import { reglasDeLaCuentaReales } from './reglas-de-la-cuenta.js';

/** Raíz de composición de las solicitudes de aprobación: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeSolicitudes() {
  const { unidadDeTrabajo, correlativos } = dependenciasCompartidas();
  const consultasMovimientos = new ConsultasMovimientosDrizzle();
  const solicitudes = new RepositorioDeSolicitudesDrizzle();
  const conceptos = new ConceptosDeMovimientos(new RepositorioConceptosDrizzle());
  const solicitar = new SolicitarMovimiento({
    unidadDeTrabajo,
    correlativos,
    repositorio: solicitudes,
    consultas: solicitudes,
    repositorioChequeras: new RepositorioChequerasDrizzle(),
    consultasMovimientos,
    conceptos,
    modulosDeOrigen: piezasDeOrigen(conceptos).modulosDeOrigen,
    reglas: reglasDeLaCuentaReales(consultasMovimientos),
    aprobaciones: puertaDeAprobacion(),
  });
  return rutasSolicitudes(new SolicitudesControlador({ solicitar }));
}
