import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AuditoriaEnMemoria, UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeEstados } from '../aplicacion/casos-uso/estados/dependencias-de-estados.js';
import type { DependenciasDeMarcos } from '../aplicacion/casos-uso/marcos/dependencias-de-marcos.js';
import type { ConsultasDeEstados } from '../aplicacion/puertos/puertos-de-estados.js';
import type { ConfiguracionDeMarco, RepositorioDeMarcos } from '../aplicacion/puertos/puertos-de-marcos.js';
import type { RangoDeFechas } from '../aplicacion/puertos/puertos-de-reportes.js';
import { cuentasDeEjemplo } from '../dominio/estados/cuentas-de-estado.soporte.js';
import type { CuentaDeEstado } from '../dominio/estados/estado.js';
import { InicioContable } from '../dominio/inicio.js';
import type { Marco } from '../dominio/marcos/marco.js';
import type { MarcoDesde } from '../dominio/marcos/marco-vigente.js';
import { IniciosEnMemoria } from './dobles-de-inicio.js';

/** Saldos fijos: cada corte y cada rango dicen lo que la prueba les ponga; lo demás es cero. */
export class ConsultasDeEstadosFijas implements ConsultasDeEstados {
  cuentasDeLaEmpresa: CuentaDeEstado[] = cuentasDeEjemplo();
  readonly saldosPorCorte = new Map<string, Map<string, number>>();
  readonly movimientosPorRango = new Map<string, Map<string, number>>();
  apertura = new Map<string, number>();
  /** Los movimientos de un rango sin las aperturas, cuando difieren de los que las incluyen. */
  readonly movimientosSinApertura = new Map<string, Map<string, number>>();
  /** Si el rango se pidió con las partidas de cierre. */
  readonly rangosConCierre: string[] = [];
  /** Si el rango se pidió con las partidas de apertura. */
  readonly rangosConApertura: string[] = [];

  async cuentas() {
    return this.cuentasDeLaEmpresa;
  }

  async saldosAFecha(corte: string) {
    return this.saldosPorCorte.get(corte) ?? new Map<string, number>();
  }

  /** Por omisión, lo de la apertura más los saldos del corte anterior a `desde`; la prueba puede fijarlo por rango. */
  readonly saldosAlInicioPorRango = new Map<string, Map<string, number>>();

  async saldosAlInicio(rango: RangoDeFechas) {
    const fijo = this.saldosAlInicioPorRango.get(`${rango.desde}|${rango.hasta}`);
    if (fijo) return fijo;
    const dia = new Date(`${rango.desde}T00:00:00Z`);
    dia.setUTCDate(dia.getUTCDate() - 1);
    return this.saldosAFecha(dia.toISOString().slice(0, 10));
  }

  /** Desde qué fecha la empresa tiene un cierre (nulo: nunca ha cerrado) y lo que es del año en el resultado. */
  cierreDesde: string | null = null;
  readonly llevadoPorRango = new Map<string, Map<string, number>>();

  async hayCierreHasta(corte: string) {
    return this.cierreDesde !== null && this.cierreDesde <= corte;
  }

  async saldosLlevadosAlResultado(rango: RangoDeFechas, { conCierre }: { conCierre: boolean }) {
    const llave = `${rango.desde}|${rango.hasta}|${conCierre ? 'cierre' : 'apertura'}`;
    return new Map(this.llevadoPorRango.get(llave));
  }

  async movimientosDelRango(rango: RangoDeFechas, opciones: { incluirCierre: boolean; incluirApertura: boolean }) {
    const llave = `${rango.desde}|${rango.hasta}`;
    if (opciones.incluirCierre) this.rangosConCierre.push(llave);
    if (opciones.incluirApertura) this.rangosConApertura.push(llave);
    const sinApertura = opciones.incluirApertura ? undefined : this.movimientosSinApertura.get(llave);
    return sinApertura ?? this.movimientosPorRango.get(llave) ?? new Map<string, number>();
  }

  readonly aperturaPorDia = new Map<string, Map<string, number>>();

  async saldosDeLaAperturaDelDia(fecha: string) {
    return this.aperturaPorDia.get(fecha) ?? new Map<string, number>();
  }

  async saldosDeLaApertura() {
    return this.apertura;
  }
}

/** Los marcos de una empresa, en memoria. */
export class MarcosEnMemoria implements RepositorioDeMarcos {
  filas: MarcoDesde[] = [];
  /** Las pruebas ponen aquí si hay partidas contabilizadas desde el ejercicio. */
  conPartidasDesde: number | null = null;

  /** Cuántas veces se tomó el candado de contabilizar. */
  candados = 0;

  async bloquearContabilizacion() {
    this.candados += 1;
  }

  async listar() {
    return [...this.filas].sort((a, b) => a.desdeEjercicio - b.desdeEjercicio);
  }

  async obtener(desdeEjercicio: number) {
    return this.filas.find((fila) => fila.desdeEjercicio === desdeEjercicio) ?? null;
  }

  async guardar(_empresaId: string, fila: MarcoDesde) {
    this.filas = [...this.filas.filter((f) => f.desdeEjercicio !== fila.desdeEjercicio), fila];
  }

  async hayPartidasDesde(ejercicio: number) {
    return this.conPartidasDesde !== null && this.conPartidasDesde >= ejercicio;
  }
}

export class MarcoPorOmisionFijo implements ConfiguracionDeMarco {
  constructor(public marco: Marco = 'niif_pymes') {}

  async marcoPorOmision() {
    return this.marco;
  }
}

export function armarDependenciasDeMarcos() {
  const dependencias: DependenciasDeMarcos = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: new MarcosEnMemoria(),
    configuracion: new MarcoPorOmisionFijo(),
    auditoria: new AuditoriaEnMemoria(),
  };
  return {
    dependencias,
    repositorio: dependencias.repositorio as MarcosEnMemoria,
    auditoria: dependencias.auditoria as AuditoriaEnMemoria,
    configuracion: dependencias.configuracion as MarcoPorOmisionFijo,
  };
}

/** Las dependencias de los estados con dobles en memoria y la contabilidad iniciada el 1 de enero de 2026. */
export async function armarDependenciasDeEstados() {
  const consultas = new ConsultasDeEstadosFijas();
  const inicios = new IniciosEnMemoria();
  const marcos = new MarcosEnMemoria();
  const configuracion = new MarcoPorOmisionFijo();
  await inicios.agregar(
    InicioContable.crear(Identificador.desde(crypto.randomUUID()), {
      fecha: '2026-01-01',
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
      plantilla: null,
      firmaRepresentante: 'Ana Pérez',
      firmaContador: 'Luis Gómez',
      registroDelContador: '1234',
    }),
  );
  const dependencias: DependenciasDeEstados = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    consultas,
    inicios,
    marcos,
    configuracion,
  };
  return { dependencias, consultas, inicios, marcos, configuracion };
}
