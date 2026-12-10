import { reglasDeLaCuentaReales } from './reglas-de-la-cuenta.js';
import { eventosDeMovimientos } from './eventos-de-movimientos.js';
import { puertaDeAprobacion } from './aprobaciones.js';
import { ConceptosDeMovimientos } from '../aplicacion/conceptos-de-movimientos.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularTransferencia } from '../aplicacion/casos-uso/transferencias/anular-transferencia.js';
import { EliminarTransferencia } from '../aplicacion/casos-uso/transferencias/eliminar-transferencia.js';
import { ListarTransferencias } from '../aplicacion/casos-uso/transferencias/listar-transferencias.js';
import { ObtenerTransferencia } from '../aplicacion/casos-uso/transferencias/obtener-transferencia.js';
import { RegistrarTransferencia } from '../aplicacion/casos-uso/transferencias/registrar-transferencia.js';
import { TransferenciasControlador } from '../http/transferencias.controlador.js';
import { rutasTransferencias } from '../http/transferencias.rutas.js';
import { ConsultasCuentasBancariasDrizzle } from '../infraestructura/persistencia/consultas-cuentas-bancarias.drizzle.js';
import { ConsultasMovimientosDrizzle } from '../infraestructura/persistencia/consultas-movimientos.drizzle.js';
import { ConsultasTransferenciasDrizzle } from '../infraestructura/persistencia/consultas-transferencias.drizzle.js';
import { RepositorioMovimientosDrizzle } from '../infraestructura/persistencia/repositorio-movimientos.drizzle.js';
import { RepositorioTransferenciasDrizzle } from '../infraestructura/persistencia/repositorio-transferencias.drizzle.js';
import { PoliticaDeMismaFechaEnAnulacionEnConfiguracion } from '../infraestructura/politica-de-misma-fecha-en-anulacion.configuracion.js';
import { conversionDeMoneda } from './conversion-de-moneda.js';

/** Las dependencias de las transferencias; también las usa la aprobación de solicitudes (`solicitudes.ts`). */
export function dependenciasDeTransferencias() {
  const { unidadDeTrabajo, auditoria, correlativos, reloj } = dependenciasCompartidas();
  const consultasMovimientos = new ConsultasMovimientosDrizzle();
  const conceptos = new ConceptosDeMovimientos(new RepositorioConceptosDrizzle());
  return {
    unidadDeTrabajo,
    auditoria,
    correlativos,
    reloj,
    conceptos,
    eventos: eventosDeMovimientos(conceptos),
    aprobaciones: puertaDeAprobacion(),
    conversion: conversionDeMoneda(),
    repositorio: new RepositorioTransferenciasDrizzle(),
    repositorioMovimientos: new RepositorioMovimientosDrizzle(),
    consultas: new ConsultasTransferenciasDrizzle(),
    consultasMovimientos,
    consultasCuentasBancarias: new ConsultasCuentasBancariasDrizzle(),
    reglas: reglasDeLaCuentaReales(consultasMovimientos),
    politicaDeMismaFecha: new PoliticaDeMismaFechaEnAnulacionEnConfiguracion(),
  };
}

/** Raíz de composición de las transferencias: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeTransferencias() {
  const dependencias = dependenciasDeTransferencias();
  const casos = {
    registrar: new RegistrarTransferencia(dependencias),
    obtener: new ObtenerTransferencia(dependencias),
    anular: new AnularTransferencia(dependencias),
    eliminar: new EliminarTransferencia(dependencias),
    listar: new ListarTransferencias(dependencias),
  };
  return rutasTransferencias(new TransferenciasControlador(casos));
}
