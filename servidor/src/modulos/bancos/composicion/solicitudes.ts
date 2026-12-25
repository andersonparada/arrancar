import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { EmitirCheque } from '../aplicacion/casos-uso/cheques/emitir-cheque.js';
import { CrearMovimiento } from '../aplicacion/casos-uso/movimientos/crear-movimiento.js';
import { AprobarSolicitud } from '../aplicacion/casos-uso/solicitudes/aprobar-solicitud.js';
import { CancelarSolicitud } from '../aplicacion/casos-uso/solicitudes/cancelar-solicitud.js';
import { EjecutorDeSolicitud } from '../aplicacion/casos-uso/solicitudes/ejecutor-de-solicitud.js';
import { ListarSolicitudes } from '../aplicacion/casos-uso/solicitudes/listar-solicitudes.js';
import { ObtenerSolicitud } from '../aplicacion/casos-uso/solicitudes/obtener-solicitud.js';
import { RechazarSolicitud } from '../aplicacion/casos-uso/solicitudes/rechazar-solicitud.js';
import { RegistrarReferenciaDeEjecucion } from '../aplicacion/casos-uso/solicitudes/registrar-referencia-de-ejecucion.js';
import { ReporteDeSolicitudes } from '../aplicacion/casos-uso/solicitudes/reporte-de-solicitudes.js';
import { SolicitarMovimiento } from '../aplicacion/casos-uso/solicitudes/solicitar-movimiento.js';
import { UltimosCambiosDeControles } from '../aplicacion/casos-uso/solicitudes/ultimos-cambios-de-controles.js';
import { RegistrarTransferencia } from '../aplicacion/casos-uso/transferencias/registrar-transferencia.js';
import { ConceptosDeMovimientos } from '../aplicacion/conceptos-de-movimientos.js';
import type { FiltroDeSolicitudes } from '../aplicacion/dto/solicitud-detallada.dto.js';
import {
  aFilasExportadasDeSolicitudes,
  columnasDelReporteDeSolicitudes,
  type FilaExportadaDeSolicitud,
} from '../http/solicitudes.columnas.js';
import { SolicitudesControlador } from '../http/solicitudes.controlador.js';
import { rutasSolicitudes } from '../http/solicitudes.rutas.js';
import { ConsultasDeCambiosDeControlesEnAuditoria } from '../infraestructura/persistencia/consultas-de-cambios-de-controles.drizzle.js';
import { ConsultasDeAprobadoresDrizzle } from '../infraestructura/persistencia/consultas-de-aprobadores.drizzle.js';
import { ConsultasDeSolicitudesDrizzle } from '../infraestructura/persistencia/consultas-de-solicitudes.drizzle.js';
import { ConsultasMovimientosDrizzle } from '../infraestructura/persistencia/consultas-movimientos.drizzle.js';
import { ConsultasChequesDrizzle } from '../infraestructura/persistencia/consultas-cheques.drizzle.js';
import { RepositorioChequerasDrizzle } from '../infraestructura/persistencia/repositorio-chequeras.drizzle.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { RepositorioDeSolicitudesDrizzle } from '../infraestructura/persistencia/repositorio-de-solicitudes.drizzle.js';
import { RepositorioMovimientosDrizzle } from '../infraestructura/persistencia/repositorio-movimientos.drizzle.js';
import { RepositorioTransferenciasDrizzle } from '../infraestructura/persistencia/repositorio-transferencias.drizzle.js';
import { ConsultasTransferenciasDrizzle } from '../infraestructura/persistencia/consultas-transferencias.drizzle.js';
import { PoliticaDeAprobacionesEnConfiguracion } from '../infraestructura/politica-de-aprobaciones.configuracion.js';
import { puertaDeAprobacion } from './aprobaciones.js';
import { dependenciasDeCheques } from './cheques.js';
import { dependenciasDeNotas } from './notas.js';
import { piezasDeOrigen } from './piezas-de-origen.js';
import { reglasDeLaCuentaReales } from './reglas-de-la-cuenta.js';
import { dependenciasDeTransferencias } from './transferencias.js';
import { terceroDelMovimiento } from './terceros.js';

/** Aprobar registra lo pedido con los mismos casos de uso que las pantallas de siempre. */
function ejecutorDeSolicitudes() {
  return new EjecutorDeSolicitud({
    emitirCheque: new EmitirCheque(dependenciasDeCheques()),
    crearMovimiento: new CrearMovimiento(dependenciasDeNotas()),
    registrarTransferencia: new RegistrarTransferencia(dependenciasDeTransferencias()),
    consultasCheques: new ConsultasChequesDrizzle(),
  });
}

/** Exporta el reporte con el mismo filtro que la pantalla; nunca se importa (es reporte). */
function intercambioDelReporte(reporte: ReporteDeSolicitudes) {
  return crearIntercambio<FilaExportadaDeSolicitud, never, FiltroDeSolicitudes>({
    nombre: 'Solicitudes de pago',
    columnas: columnasDelReporteDeSolicitudes,
    validar: () => ({ errores: [] }),
    listar: async (operador, filtro) => aFilasExportadasDeSolicitudes(await reporte.ejecutar(operador, filtro ?? {})),
    soloExportar: true,
    crear: () => {
      throw new Error('El reporte de solicitudes de pago no se importa.');
    },
  });
}

/** Solicitar valida lo mismo que registrar, así que arma las mismas piezas que las notas y los cheques. */
function solicitar(comunes: ReturnType<typeof piezasComunes>) {
  const consultasMovimientos = new ConsultasMovimientosDrizzle();
  const conceptos = new ConceptosDeMovimientos(new RepositorioConceptosDrizzle());
  return new SolicitarMovimiento({
    ...comunes,
    correlativos: dependenciasCompartidas().correlativos,
    repositorioChequeras: new RepositorioChequerasDrizzle(),
    consultasMovimientos,
    conceptos,
    modulosDeOrigen: piezasDeOrigen(conceptos).modulosDeOrigen,
    reglas: reglasDeLaCuentaReales(consultasMovimientos),
    aprobaciones: puertaDeAprobacion(),
    aprobadores: new ConsultasDeAprobadoresDrizzle(),
    terceros: terceroDelMovimiento(),
  });
}

/** La referencia del banco se escribe en la nota (o en la transferencia y sus dos notas) que nació de aprobar. */
function referencia(comunes: ReturnType<typeof piezasComunes>) {
  return new RegistrarReferenciaDeEjecucion({
    unidadDeTrabajo: comunes.unidadDeTrabajo,
    repositorio: comunes.repositorio,
    consultas: comunes.consultas,
    auditoria: dependenciasCompartidas().auditoria,
    repositorioMovimientos: new RepositorioMovimientosDrizzle(),
    consultasMovimientos: new ConsultasMovimientosDrizzle(),
    repositorioTransferencias: new RepositorioTransferenciasDrizzle(),
    consultasTransferencias: new ConsultasTransferenciasDrizzle(),
  });
}

function piezasComunes() {
  return {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    repositorio: new RepositorioDeSolicitudesDrizzle(),
    consultas: new ConsultasDeSolicitudesDrizzle(),
  };
}

/** Raíz de composición de las solicitudes de aprobación: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeSolicitudes() {
  const comunes = piezasComunes();
  const { auditoria, reloj } = dependenciasCompartidas();
  const resolucion = { ...comunes, auditoria, reloj, ejecutor: ejecutorDeSolicitudes() };
  const reporte = new ReporteDeSolicitudes(comunes);
  const casos = {
    solicitar: solicitar(comunes),
    obtener: new ObtenerSolicitud(comunes),
    listar: new ListarSolicitudes({
      ...comunes,
      politica: new PoliticaDeAprobacionesEnConfiguracion(),
      aprobadores: new ConsultasDeAprobadoresDrizzle(),
    }),
    aprobar: new AprobarSolicitud(resolucion),
    rechazar: new RechazarSolicitud(resolucion),
    cancelar: new CancelarSolicitud(resolucion),
    referencia: referencia(comunes),
    reporte,
    cambiosDeControles: new UltimosCambiosDeControles({
      unidadDeTrabajo: comunes.unidadDeTrabajo,
      cambios: new ConsultasDeCambiosDeControlesEnAuditoria(),
    }),
  };
  return rutasSolicitudes(new SolicitudesControlador(casos), intercambioDelReporte(reporte));
}
