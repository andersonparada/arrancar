import { conversionDePrueba } from '../../../pruebas/dobles-de-moneda.js';
import { terceroDePrueba } from '../../../pruebas/dobles-de-terceros.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Movimiento } from '../../../dominio/movimiento.js';
import { ChequerasEnMemoria } from '../../../pruebas/dobles-de-chequeras.js';
import { ChequesEnMemoria, CuentasPorPagarFijo, LimiteDeChequeraFijo } from '../../../pruebas/dobles-de-cheques.js';
import { piezasDeOrigenEnMemoria } from '../../../pruebas/dobles-de-origen.js';
import {
  MovimientosEnMemoria,
  PoliticaDeMismaFechaFija,
  PoliticaDeSobregiroFija,
} from '../../../pruebas/dobles-de-movimientos.js';
import {
  CONCEPTO_GENERAL,
  CONCEPTO_SALDO_INICIAL,
  conceptosDeMovimientosDe,
  conceptosSembrados,
} from '../../../pruebas/conceptos-de-prueba.js';
import { puertaDeAprobacionDePrueba } from '../../../pruebas/dobles-de-aprobaciones.js';
import type { Dobles, EntornoDeCheques, OpcionesDelEntorno } from './soporte-de-pruebas-de-cheques.tipos.js';
import { EventosDeMovimientos } from '../../eventos-de-movimientos.js';
import { ReglasDeLaCuenta } from '../../reglas-de-la-cuenta.js';
import { CrearChequera } from '../chequeras/crear-chequera.js';
import { ActualizarMovimiento } from '../movimientos/actualizar-movimiento.js';
import { AnularMovimiento } from '../movimientos/anular-movimiento.js';
import { AnularCheque } from './anular-cheque.js';
import { BlanquearCheque } from './blanquear-cheque.js';
import { CorregirCondicionesDelCheque } from './corregir-condiciones-del-cheque.js';
import { EmitirCheque } from './emitir-cheque.js';
import { PasarChequeAOtroFormulario } from './pasar-cheque-a-otro-formulario.js';
import { ListarChequesDeLaEmpresa } from './listar-cheques-de-la-empresa.js';
import { SiguienteChequeDisponible } from './siguiente-cheque-disponible.js';
import { CARGA_SIN_FECHA_DE_INICIO } from '../../../pruebas/dobles-de-carga-inicial.js';

export const operador = operadorDePrueba();
export const CUENTA = '00000000-0000-4000-8000-000000000001';

/** El origen arranca con saldo, como en la vida real, para poder debitarlo. */
async function conSaldoInicial(movimientos: MovimientosEnMemoria): Promise<void> {
  const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
  await movimientos.agregar(
    Movimiento.crear(empresaId, {
      cuentaBancariaId: CUENTA,
      tipo: 'credito',
      fecha: '2026-01-01',
      monto: '1000.00',
      saldoInicial: true,
      referencia: null,
      beneficiario: null,
      observaciones: null,
      conceptoId: CONCEPTO_SALDO_INICIAL,
    }),
  );
}

async function armarDobles(): Promise<Dobles> {
  const movimientos = new MovimientosEnMemoria();
  await conSaldoInicial(movimientos);
  const cheques = new ChequesEnMemoria();
  const chequeras = new ChequerasEnMemoria(cheques);
  cheques.vincularChequeras(chequeras);
  cheques.vincularMovimientos(movimientos);
  chequeras.nombrarCuenta(CUENTA, 'Cuenta de prueba');
  return { movimientos, cheques, chequeras, auditoria: new AuditoriaEnMemoria() };
}

function dependenciasDeChequeras(
  { movimientos, cheques, chequeras, auditoria }: Dobles,
  unidadDeTrabajo: UnidadDeTrabajo,
) {
  return {
    unidadDeTrabajo,
    repositorio: chequeras,
    repositorioCheques: cheques,
    consultas: chequeras,
    consultasMovimientos: movimientos,
    limiteDeChequera: new LimiteDeChequeraFijo(5000),
    auditoria,
  };
}

const conMonedaYTercero = (movimientos: Dobles['movimientos']) => ({
  conversion: conversionDePrueba(movimientos),
  terceros: terceroDePrueba(),
});

function dependenciasDeCheques(
  { movimientos, cheques, chequeras, auditoria }: Dobles,
  { unidadDeTrabajo, reglas, reloj, cuentasPorPagarActivo, aprobaciones }: EntornoDeCheques,
  publicadorEventos: PublicadorEventosEnMemoria,
) {
  const conceptos = conceptosDeMovimientosDe(conceptosSembrados());
  return {
    unidadDeTrabajo,
    repositorio: cheques,
    repositorioChequeras: chequeras,
    repositorioMovimientos: movimientos,
    consultas: cheques,
    consultasMovimientos: movimientos,
    ...conMonedaYTercero(movimientos),
    reglas,
    auditoria,
    correlativos: new CorrelativosEnMemoria(),
    reloj,
    publicadorEventos,
    eventos: new EventosDeMovimientos(publicadorEventos, conceptos, reloj),
    conceptos,
    aprobaciones,
    ...piezasDeOrigenEnMemoria(conceptos, new CuentasPorPagarFijo(cuentasPorPagarActivo)),
  };
}

type EntornoDeMovimientos = Pick<EntornoDeCheques, 'unidadDeTrabajo' | 'reglas' | 'reloj' | 'aprobaciones'>;

function dependenciasDeMovimientos(
  { movimientos, auditoria }: Dobles,
  { unidadDeTrabajo, reglas, reloj, aprobaciones }: EntornoDeMovimientos,
) {
  const conceptos = conceptosDeMovimientosDe(conceptosSembrados());
  return {
    eventos: new EventosDeMovimientos(new PublicadorEventosEnMemoria(), conceptos, reloj),
    unidadDeTrabajo,
    repositorio: movimientos,
    consultas: movimientos,
    conversion: conversionDePrueba(movimientos),
    terceros: terceroDePrueba(),
    reglas,
    auditoria,
    correlativos: new CorrelativosEnMemoria(),
    reloj,
    conceptos,
    politicaDeMismaFecha: new PoliticaDeMismaFechaFija(),
    aprobaciones,
    ...piezasDeOrigenEnMemoria(conceptos, new CuentasPorPagarFijo(false)),
  };
}

function dependenciasDe(
  dobles: Dobles,
  { permiteSobregiro, reloj, cuentasPorPagarActivo, reglasDeAprobacion }: OpcionesDelEntorno,
) {
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  const eventos = new PublicadorEventosEnMemoria();
  const politicaDeSobregiro = new PoliticaDeSobregiroFija(permiteSobregiro);
  const reglas = new ReglasDeLaCuenta({
    consultas: dobles.movimientos,
    politicaDeSobregiro,
    cargaInicial: CARGA_SIN_FECHA_DE_INICIO,
  });
  const { puerta, ...aprobaciones } = puertaDeAprobacionDePrueba(reglasDeAprobacion);
  const entorno = { unidadDeTrabajo, reglas, reloj, aprobaciones: puerta };
  return {
    eventos,
    aprobaciones,
    deChequeras: dependenciasDeChequeras(dobles, unidadDeTrabajo),
    deCheques: dependenciasDeCheques(dobles, { ...entorno, cuentasPorPagarActivo }, eventos),
    deMovimientos: dependenciasDeMovimientos(dobles, entorno),
  };
}

/** La chequera del 1 al 5 de la cuenta de prueba y su primer cheque. */
async function primeraChequera(dobles: Dobles, deChequeras: ReturnType<typeof dependenciasDeChequeras>) {
  const datosDeChequera = { cuentaBancariaId: CUENTA, serie: null, desde: 1, hasta: 5 };
  const chequera = await new CrearChequera(deChequeras).ejecutar(operador, datosDeChequera);
  const primerCheque = (await dobles.cheques.listarDeLaChequera(chequera.id))[0]!;
  return { chequeraId: chequera.id, chequeId: primerCheque.id };
}

/** Todo lo que las pruebas de cheques necesitan: los casos de uso y los dobles con que se armaron. */
export async function armarEntorno(opciones: Partial<OpcionesDelEntorno> = {}) {
  const dobles = await armarDobles();
  const { eventos, aprobaciones, deChequeras, deCheques, deMovimientos } = dependenciasDe(dobles, {
    permiteSobregiro: false,
    reloj: new RelojFijo(),
    cuentasPorPagarActivo: false,
    reglasDeAprobacion: {},
    ...opciones,
  });
  return {
    ...dobles,
    eventos,
    aprobaciones,
    ...(await primeraChequera(dobles, deChequeras)),
    emitir: new EmitirCheque(deCheques),
    anular: new AnularCheque(deCheques),
    corregirCondiciones: new CorregirCondicionesDelCheque(deCheques),
    pasar: new PasarChequeAOtroFormulario(deCheques),
    blanquear: new BlanquearCheque(deCheques),
    siguiente: new SiguienteChequeDisponible(deCheques),
    listar: new ListarChequesDeLaEmpresa(deCheques),
    actualizarMovimiento: new ActualizarMovimiento(deMovimientos),
    anularMovimiento: new AnularMovimiento(deMovimientos),
  };
}

/** Los datos de emitir un cheque, con lo que se quiera cambiar. */
export const emisionDe = (chequeId: string, cambios: Record<string, unknown> = {}) => ({
  chequeId,
  fecha: '2026-02-01',
  monto: '100.00',
  beneficiario: 'Proveedor S.A.',
  noNegociable: true,
  conceptoId: CONCEPTO_GENERAL,
  referencia: null,
  observaciones: null,
  ...cambios,
});
