import { ConceptosDeMovimientos } from '../aplicacion/conceptos-de-movimientos.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularCheque } from '../aplicacion/casos-uso/cheques/anular-cheque.js';
import { BlanquearCheque } from '../aplicacion/casos-uso/cheques/blanquear-cheque.js';
import { CorregirCondicionesDelCheque } from '../aplicacion/casos-uso/cheques/corregir-condiciones-del-cheque.js';
import { PasarChequeAOtroFormulario } from '../aplicacion/casos-uso/cheques/pasar-cheque-a-otro-formulario.js';
import { EmitirCheque } from '../aplicacion/casos-uso/cheques/emitir-cheque.js';
import { ListarChequesDeLaEmpresa } from '../aplicacion/casos-uso/cheques/listar-cheques-de-la-empresa.js';
import { SiguienteChequeDisponible } from '../aplicacion/casos-uso/cheques/siguiente-cheque-disponible.js';
import { AsignarTercero } from '../aplicacion/casos-uso/movimientos/asignar-tercero.js';
import { ReclasificarMovimientos } from '../aplicacion/casos-uso/movimientos/reclasificar-movimientos.js';
import { casosDeSugerencias } from './sugerencias.js';
import { ChequesControlador } from '../http/cheques.controlador.js';
import { rutasCheques } from '../http/cheques.rutas.js';
import { ConsultasChequesDrizzle } from '../infraestructura/persistencia/consultas-cheques.drizzle.js';
import { ConsultasMovimientosDrizzle } from '../infraestructura/persistencia/consultas-movimientos.drizzle.js';
import { RepositorioChequerasDrizzle } from '../infraestructura/persistencia/repositorio-chequeras.drizzle.js';
import { RepositorioChequesDrizzle } from '../infraestructura/persistencia/repositorio-cheques.drizzle.js';
import { RepositorioMovimientosDrizzle } from '../infraestructura/persistencia/repositorio-movimientos.drizzle.js';
import { puertaDeAprobacion } from './aprobaciones.js';
import { eventosDeMovimientos } from './eventos-de-movimientos.js';
import { piezasDeOrigen } from './piezas-de-origen.js';
import { reglasDeLaCuentaReales } from './reglas-de-la-cuenta.js';
import { conversionDeMoneda } from './conversion-de-moneda.js';
import { terceroDelMovimiento } from './terceros.js';

/** Las dependencias de los casos de uso de cheques; también las usa la anulación en lote de caducos. */
export function dependenciasDeCheques() {
  const compartidas = dependenciasCompartidas();
  const { unidadDeTrabajo, auditoria, correlativos, reloj } = compartidas;
  const consultasMovimientos = new ConsultasMovimientosDrizzle();
  const conceptos = new ConceptosDeMovimientos(new RepositorioConceptosDrizzle());
  return {
    unidadDeTrabajo,
    auditoria,
    correlativos,
    reloj,
    publicadorEventos: compartidas.publicadorDeEventos,
    conceptos,
    eventos: eventosDeMovimientos(conceptos),
    ...piezasDeOrigen(conceptos),
    aprobaciones: puertaDeAprobacion(),
    conversion: conversionDeMoneda(),
    terceros: terceroDelMovimiento(),
    repositorio: new RepositorioChequesDrizzle(),
    repositorioChequeras: new RepositorioChequerasDrizzle(),
    repositorioMovimientos: new RepositorioMovimientosDrizzle(),
    consultas: new ConsultasChequesDrizzle(),
    consultasMovimientos,
    reglas: reglasDeLaCuentaReales(consultasMovimientos),
  };
}

/** Reclasificar el concepto de cheques ya emitidos y decir de quién es su dinero. */
function correccionesDeCheques(dependencias: ReturnType<typeof dependenciasDeCheques>) {
  const deMovimientos = {
    unidadDeTrabajo: dependencias.unidadDeTrabajo,
    repositorio: dependencias.repositorioMovimientos,
    consultas: dependencias.consultasMovimientos,
    auditoria: dependencias.auditoria,
    conceptos: dependencias.conceptos,
    modulosDeOrigen: dependencias.modulosDeOrigen,
    revisor: dependencias.revisor,
    eventos: dependencias.eventos,
    terceros: dependencias.terceros,
  };
  return {
    reclasificar: new ReclasificarMovimientos(deMovimientos, 'cheques'),
    asignarTercero: new AsignarTercero(deMovimientos, 'cheques'),
  };
}

/** Raíz de composición de los cheques: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeCheques() {
  const dependencias = dependenciasDeCheques();
  const casos = {
    listar: new ListarChequesDeLaEmpresa(dependencias),
    siguienteDisponible: new SiguienteChequeDisponible(dependencias),
    emitir: new EmitirCheque(dependencias),
    anular: new AnularCheque(dependencias),
    corregirCondiciones: new CorregirCondicionesDelCheque(dependencias),
    cambiarFormulario: new PasarChequeAOtroFormulario(dependencias),
    blanquear: new BlanquearCheque(dependencias),
    ...correccionesDeCheques(dependencias),
    sugerirAlCapturar: casosDeSugerencias(dependencias).sugerirAlCapturar,
  };
  return rutasCheques(new ChequesControlador(casos));
}
