import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/bancos.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularCheque } from '../aplicacion/casos-uso/cheques/anular-cheque.js';
import { EmitirCheque } from '../aplicacion/casos-uso/cheques/emitir-cheque.js';
import { AnularMovimiento } from '../aplicacion/casos-uso/movimientos/anular-movimiento.js';
import { CrearMovimiento } from '../aplicacion/casos-uso/movimientos/crear-movimiento.js';
import { AnularMovimientoDeOrigen } from '../aplicacion/casos-uso/ordenes/anular-movimiento-de-origen.js';
import { ConsultarConciliadaHasta } from '../aplicacion/casos-uso/ordenes/consultar-conciliada-hasta.js';
import { DesligarChequeDeApertura } from '../aplicacion/casos-uso/ordenes/desligar-cheque-de-apertura.js';
import { DesligarPagoSustitutoDeApertura } from '../aplicacion/casos-uso/ordenes/desligar-pago-sustituto-de-apertura.js';
import { LigarChequeDeApertura } from '../aplicacion/casos-uso/ordenes/ligar-cheque-de-apertura.js';
import { LigarNotaDeCreditoAlOrigen } from '../aplicacion/casos-uso/ordenes/ligar-nota-de-credito-al-origen.js';
import { LigarPagoSustitutoDeApertura } from '../aplicacion/casos-uso/ordenes/ligar-pago-sustituto-de-apertura.js';
import type { CargaInicial } from '../aplicacion/puertos/carga-inicial.js';
import { ConsultasDeSugerenciasDrizzle } from '../infraestructura/persistencia/consultas-de-sugerencias.drizzle.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { PoliticaDeAprobacionesEnConfiguracion } from '../infraestructura/politica-de-aprobaciones.configuracion.js';
import { ConsultarControlDeAprobacion } from '../aplicacion/casos-uso/ordenes/consultar-control-de-aprobacion.js';
import { EvaluarAprobacion } from '../aplicacion/casos-uso/ordenes/evaluar-aprobacion.js';
import { EmitirChequeDeOrigen } from '../aplicacion/casos-uso/ordenes/emitir-cheque-de-origen.js';
import { FijarDesgloseDeConceptos } from '../aplicacion/casos-uso/ordenes/fijar-desglose-de-conceptos.js';
import { MediosDePagoDeBancos } from '../aplicacion/casos-uso/ordenes/medios-de-pago.js';
import { RegistrarNotaDeOrigen } from '../aplicacion/casos-uso/ordenes/registrar-nota-de-origen.js';
import { ConsultasChequerasDrizzle } from '../infraestructura/persistencia/consultas-chequeras.drizzle.js';
import { ConsultasChequesDrizzle } from '../infraestructura/persistencia/consultas-cheques.drizzle.js';
import { ConsultasCuentasBancariasDrizzle } from '../infraestructura/persistencia/consultas-cuentas-bancarias.drizzle.js';
import { puertaDeAprobacion } from './aprobaciones.js';
import { dependenciasDeCheques } from './cheques.js';
import { dependenciasDeNotas } from './notas.js';

const MODULO = 'bancos';

/**
 * Atiende por el mediador las órdenes de Bancos (`core/contratos/bancos.contratos.ts`): cada una corre el mismo caso de
 * uso que la pantalla, con el origen y los conceptos ya resueltos. Bancos no pide permiso propio: el permiso lo exige la
 * ruta del módulo que origina la orden.
 */
function atenderOrdenes(): void {
  const deCheques = dependenciasDeCheques();
  const deNotas = dependenciasDeNotas();
  const { mediosDePago, emitirCheque } = casosDeCheques(deCheques);
  const { registrarNota, anular, fijarDesglose } = casosDeMovimientos(deCheques, deNotas);

  mediador.atender(MODULO, 'bancos.medios_de_pago', (datos, operador) => mediosDePago.ejecutar(operador, datos));
  mediador.atender(MODULO, 'bancos.emitir_cheque_de_origen', (datos, operador) =>
    emitirCheque.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'bancos.registrar_nota_de_origen', (datos, operador) =>
    registrarNota.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'bancos.anular_movimiento_de_origen', (datos, operador) => anular.ejecutar(operador, datos));
  mediador.atender(MODULO, 'bancos.fijar_desglose_de_conceptos', (datos, operador) =>
    fijarDesglose.ejecutar(operador, datos),
  );
  const evaluar = new EvaluarAprobacion({
    unidadDeTrabajo: deCheques.unidadDeTrabajo,
    aprobaciones: puertaDeAprobacion(),
  });
  mediador.atender(MODULO, 'bancos.evaluar_aprobacion', (datos, operador) => evaluar.ejecutar(operador, datos));
  atenderControlDeAprobacion(deCheques.unidadDeTrabajo);
  atenderConciliadaHasta(deNotas);
  atenderChequesDeApertura(deNotas);
}

/** Las órdenes que ligan y desligan el posfechado de la carga inicial (CP-AP, diseño §2.7). */
function atenderControlDeAprobacion(unidadDeTrabajo: UnidadDeTrabajo): void {
  const politica = new PoliticaDeAprobacionesEnConfiguracion();
  const control = new ConsultarControlDeAprobacion({ unidadDeTrabajo, politica });
  mediador.atender(MODULO, 'bancos.control_de_aprobacion', (datos, operador) => control.ejecutar(operador, datos));
}

function atenderConciliadaHasta({ unidadDeTrabajo, consultas }: ReturnType<typeof dependenciasDeNotas>): void {
  const conciliada = new ConsultarConciliadaHasta({ unidadDeTrabajo, consultas });
  mediador.atender(MODULO, 'bancos.conciliada_hasta', (datos, operador) => conciliada.ejecutar(operador, datos));
}

function atenderChequesDeApertura(deNotas: ReturnType<typeof dependenciasDeNotas>): void {
  const consultasDeSugerencias = new ConsultasDeSugerenciasDrizzle();
  const cargaInicial = new CargaInicialEnMediador();
  const ligar = new LigarChequeDeApertura({ ...deNotas, cargaInicial, consultasDeSugerencias });
  const desligar = new DesligarChequeDeApertura(deNotas);
  mediador.atender(MODULO, 'bancos.ligar_cheque_de_apertura', (datos, operador) => ligar.ejecutar(operador, datos));
  mediador.atender(MODULO, 'bancos.desligar_cheque_de_apertura', (datos, operador) =>
    desligar.ejecutar(operador, datos),
  );
  atenderPagosSustitutos(deNotas, cargaInicial);
  const ligarNota = new LigarNotaDeCreditoAlOrigen(deNotas);
  mediador.atender(MODULO, 'bancos.ligar_nota_de_credito_al_origen', (datos, operador) =>
    ligarNota.ejecutar(operador, datos),
  );
}

/** Las órdenes que ligan y desligan el pago sustituto de un cheque de apertura anulado (CP-AP, diseño §2.7). */
function atenderPagosSustitutos(deNotas: ReturnType<typeof dependenciasDeNotas>, cargaInicial: CargaInicial): void {
  const ligar = new LigarPagoSustitutoDeApertura({ ...deNotas, cargaInicial });
  const desligar = new DesligarPagoSustitutoDeApertura(deNotas);
  mediador.atender(MODULO, 'bancos.ligar_pago_sustituto_de_apertura', (datos, operador) =>
    ligar.ejecutar(operador, datos),
  );
  mediador.atender(MODULO, 'bancos.desligar_pago_sustituto_de_apertura', (datos, operador) =>
    desligar.ejecutar(operador, datos),
  );
}

function casosDeCheques(deCheques: ReturnType<typeof dependenciasDeCheques>) {
  const { unidadDeTrabajo, consultasMovimientos } = deCheques;
  const cheques = new ConsultasChequesDrizzle();
  return {
    mediosDePago: new MediosDePagoDeBancos({
      unidadDeTrabajo,
      movimientos: consultasMovimientos,
      cuentas: new ConsultasCuentasBancariasDrizzle(),
      chequeras: new ConsultasChequerasDrizzle(),
      cheques,
    }),
    emitirCheque: new EmitirChequeDeOrigen({
      unidadDeTrabajo,
      consultas: cheques,
      emitir: new EmitirCheque(deCheques),
    }),
  };
}

function casosDeMovimientos(
  deCheques: ReturnType<typeof dependenciasDeCheques>,
  deNotas: ReturnType<typeof dependenciasDeNotas>,
) {
  const { unidadDeTrabajo, consultas, repositorio, desglose } = deNotas;
  return {
    registrarNota: new RegistrarNotaDeOrigen(new CrearMovimiento(deNotas)),
    anular: new AnularMovimientoDeOrigen({
      unidadDeTrabajo,
      consultas,
      repositorio,
      anularCheque: new AnularCheque(deCheques),
      anularMovimiento: new AnularMovimiento(deNotas),
    }),
    fijarDesglose: new FijarDesgloseDeConceptos({ unidadDeTrabajo, consultas, repositorio, desglose }),
  };
}

/** Sin rutas HTTP: las órdenes de Bancos solo llegan por el mediador, nunca por la API. */
export function ordenesDeBancos(): FastifyPluginAsync {
  atenderOrdenes();
  return async () => {};
}
