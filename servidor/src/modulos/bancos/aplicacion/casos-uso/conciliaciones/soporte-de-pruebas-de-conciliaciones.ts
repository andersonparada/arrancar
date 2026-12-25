import { conversionDePrueba } from '../../../pruebas/dobles-de-moneda.js';
import { terceroDePrueba } from '../../../pruebas/dobles-de-terceros.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { randomUUID } from 'node:crypto';
import type { ParteDeApertura } from '../../../dominio/partes-de-apertura.js';
import { Movimiento } from '../../../dominio/movimiento.js';
import { CortesEnMemoria } from '../../../pruebas/dobles-de-cortes.js';
import { ConciliacionesEnMemoria } from '../../../pruebas/dobles-de-conciliaciones.js';
import { DocumentosEnMemoria, PoliticaDeEstadoDeCuentaFija } from '../../../pruebas/dobles-de-estado-de-cuenta.js';
import {
  MovimientosEnMemoria,
  PoliticaDeMismaFechaFija,
  PoliticaDeSobregiroFija,
} from '../../../pruebas/dobles-de-movimientos.js';
import {
  CONCEPTO_GENERAL,
  conceptosDeMovimientosDe,
  conceptosSembrados,
} from '../../../pruebas/conceptos-de-prueba.js';
import { CuentasPorPagarFijo } from '../../../pruebas/dobles-de-cheques.js';
import { piezasDeOrigenEnMemoria } from '../../../pruebas/dobles-de-origen.js';
import { eventosDePrueba } from '../../../pruebas/dobles-de-eventos.js';
import { puertaDeAprobacionDePrueba } from '../../../pruebas/dobles-de-aprobaciones.js';
import { ReglasDeLaCuenta } from '../../reglas-de-la-cuenta.js';
import { AnularMovimiento } from '../movimientos/anular-movimiento.js';
import { CrearMovimiento } from '../movimientos/crear-movimiento.js';
import { AbrirEstadoDeCuenta } from './abrir-estado-de-cuenta.js';
import { AutorizarConciliacion } from './autorizar-conciliacion.js';
import { DevolverConciliacion } from './devolver-conciliacion.js';
import { EliminarConciliacion } from './eliminar-conciliacion.js';
import { IniciarConciliacion } from './iniciar-conciliacion.js';
import { ListarConciliaciones } from './listar-conciliaciones.js';
import { MarcarMovimientos } from './marcar-movimientos.js';
import { ObtenerConciliacion } from './obtener-conciliacion.js';
import { QuitarEstadoDeCuenta } from './quitar-estado-de-cuenta.js';
import { SubirEstadoDeCuenta } from './subir-estado-de-cuenta.js';
import { TerminarConciliacion } from './terminar-conciliacion.js';
import { TranscribirSaldo } from './transcribir-saldo.js';
import type { CargaInicial } from '../../puertos/carga-inicial.js';
import { CARGA_SIN_FECHA_DE_INICIO } from '../../../pruebas/dobles-de-carga-inicial.js';

export const operador = operadorDePrueba();
/** Otra persona de la misma empresa: la que autoriza (no puede ser quien elaboró). */
export const otroOperador = operadorDePrueba({ empresaId: operador.empresaId, cuentaId: operador.cuentaId });
export const CUENTA = '00000000-0000-4000-8000-000000000001';
const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);

export const inicio = (cambios: Record<string, unknown> = {}) => ({
  cuentaBancariaId: CUENTA,
  anio: 2026,
  mes: 1,
  ...cambios,
});

export const marcarSaldoInicial = (candidatos: { id: string; saldoInicial: boolean }[]) => [
  candidatos.find((m) => m.saldoInicial)!.id,
];

const SIN_SOBREGIRO = new PoliticaDeSobregiroFija(false);

function dependenciasComunes(auditoria: AuditoriaEnMemoria) {
  return {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: new RelojFijo(),
    conceptos: conceptosDeMovimientosDe(conceptosSembrados()),
  };
}

interface DoblesDePrueba {
  cargaInicial: CargaInicial;
  movimientos: MovimientosEnMemoria;
  conciliaciones: ConciliacionesEnMemoria;
  auditoria: AuditoriaEnMemoria;
  documentos: DocumentosEnMemoria;
  politicaDeEstadoDeCuenta: PoliticaDeEstadoDeCuentaFija;
}

const reglasSinSobregiro = (consultas: MovimientosEnMemoria) =>
  new ReglasDeLaCuenta({ consultas, politicaDeSobregiro: SIN_SOBREGIRO, cargaInicial: CARGA_SIN_FECHA_DE_INICIO });

function dependenciasDeConciliacionesDe(dobles: DoblesDePrueba, comunes: ReturnType<typeof dependenciasComunes>) {
  const { movimientos, conciliaciones, documentos, politicaDeEstadoDeCuenta, cargaInicial } = dobles;
  return {
    ...comunes,
    repositorio: conciliaciones,
    consultas: conciliaciones,
    consultasMovimientos: movimientos,
    documentos,
    politicaDeEstadoDeCuenta,
    cargaInicial,
    cortes: new CortesEnMemoria(conciliaciones),
  };
}

function dependenciasDePrueba(dobles: DoblesDePrueba) {
  const { movimientos, auditoria } = dobles;
  const reglas = reglasSinSobregiro(movimientos);
  const comunes = dependenciasComunes(auditoria);
  const deConciliaciones = dependenciasDeConciliacionesDe(dobles, comunes);
  const deMovimientos = {
    ...comunes,
    repositorio: movimientos,
    consultas: movimientos,
    conversion: conversionDePrueba(movimientos),
    terceros: terceroDePrueba(),
    reglas,
    correlativos: new CorrelativosEnMemoria(),
    politicaDeMismaFecha: new PoliticaDeMismaFechaFija(),
    aprobaciones: puertaDeAprobacionDePrueba().puerta,
    ...eventosDePrueba(comunes.conceptos),
    ...piezasDeOrigenEnMemoria(comunes.conceptos, new CuentasPorPagarFijo(false)),
  };
  return { deConciliaciones, deMovimientos };
}

function casosDeConciliaciones(deConciliaciones: ReturnType<typeof dependenciasDePrueba>['deConciliaciones']) {
  return {
    iniciar: new IniciarConciliacion(deConciliaciones),
    obtener: new ObtenerConciliacion(deConciliaciones),
    listar: new ListarConciliaciones(deConciliaciones),
    marcar: new MarcarMovimientos(deConciliaciones),
    transcribirSaldo: new TranscribirSaldo(deConciliaciones),
    subirEstadoDeCuenta: new SubirEstadoDeCuenta(deConciliaciones),
    quitarEstadoDeCuenta: new QuitarEstadoDeCuenta(deConciliaciones),
    abrirEstadoDeCuenta: new AbrirEstadoDeCuenta(deConciliaciones),
    terminar: new TerminarConciliacion(deConciliaciones),
    autorizar: new AutorizarConciliacion(deConciliaciones),
    devolver: new DevolverConciliacion(deConciliaciones),
    eliminar: new EliminarConciliacion(deConciliaciones),
  };
}

/** Arma los casos de uso de conciliaciones sobre dobles en memoria frescos. */
export function casosDeUsoDeConciliaciones(cargaInicial: CargaInicial = CARGA_SIN_FECHA_DE_INICIO) {
  const movimientos = new MovimientosEnMemoria();
  const conciliaciones = new ConciliacionesEnMemoria();
  conciliaciones.vincularMovimientos(movimientos);
  const auditoria = new AuditoriaEnMemoria();
  const documentos = new DocumentosEnMemoria();
  conciliaciones.documentos = documentos;
  const politicaDeEstadoDeCuenta = new PoliticaDeEstadoDeCuentaFija(false);
  const { deConciliaciones, deMovimientos } = dependenciasDePrueba({
    movimientos,
    conciliaciones,
    auditoria,
    documentos,
    politicaDeEstadoDeCuenta,
    cargaInicial,
  });

  const casos = {
    ...casosDeConciliaciones(deConciliaciones),
    crearMovimiento: new CrearMovimiento(deMovimientos),
    anularMovimiento: new AnularMovimiento(deMovimientos),
  };
  const { cortes } = deConciliaciones;
  return { casos, movimientos, conciliaciones, auditoria, documentos, politicaDeEstadoDeCuenta, cortes };
}

export async function agregarMovimiento(
  movimientos: MovimientosEnMemoria,
  datos: {
    fecha: string;
    monto: string;
    tipo?: 'credito' | 'debito' | 'cheque';
    saldoInicial?: boolean;
    beneficiario?: string | null;
    /** La parte de la carga inicial que es (el saldo del banco, un cheque posfechado…). */
    parte?: ParteDeApertura;
  },
): Promise<string> {
  const { fecha, monto, parte } = datos;
  const movimiento = Movimiento.crear(
    empresaId,
    {
      ...{ cuentaBancariaId: CUENTA, tipo: datos.tipo ?? 'credito', fecha, monto },
      ...{ saldoInicial: datos.saldoInicial ?? false, referencia: null, observaciones: null },
      ...{ beneficiario: datos.beneficiario ?? null, conceptoId: CONCEPTO_GENERAL },
    },
    parte ? { apertura: { parte, saldoInicialId: randomUUID() } } : {},
  );
  await movimientos.agregar(movimiento);
  return movimiento.id.valor;
}

/** Transcribe el saldo que calculan las marcas (el que muestra el estado de cuenta) y termina la conciliación. */
export async function terminarConSaldo(
  casos: ReturnType<typeof casosDeUsoDeConciliaciones>['casos'],
  quien: typeof operador,
  conciliacionId: string,
) {
  const { saldoQueDebeMostrarElEstadoDeCuenta } = await casos.obtener.ejecutar(quien, conciliacionId);
  await casos.transcribirSaldo.ejecutar(quien, { conciliacionId, saldo: saldoQueDebeMostrarElEstadoDeCuenta });
  return casos.terminar.ejecutar(quien, conciliacionId);
}

/**
 * Inicia, marca (lo que elija `elegirMarcas` entre los candidatos), termina y
 * autoriza (con otro usuario) el mes dado; deja la cuenta conciliada hasta su
 * fin de mes. Sin `elegirMarcas`, no marca nada.
 */
export async function conciliarYAutorizar(
  entorno: ReturnType<typeof casosDeUsoDeConciliaciones>,
  mes: number,
  elegirMarcas: (candidatos: { id: string; saldoInicial: boolean }[]) => string[] = () => [],
): Promise<string> {
  const { casos, movimientos } = entorno;
  const iniciada = await casos.iniciar.ejecutar(operador, inicio({ mes }));
  const idsAMarcar = elegirMarcas(iniciada.candidatos);
  await casos.marcar.ejecutar(operador, { conciliacionId: iniciada.id, movimientoIds: idsAMarcar });
  await terminarConSaldo(casos, operador, iniciada.id);
  await casos.autorizar.ejecutar(otroOperador, iniciada.id);
  movimientos.fechaConciliadaHasta = `2026-${String(mes).padStart(2, '0')}-${mes === 2 ? '28' : '31'}`;
  return iniciada.id;
}
