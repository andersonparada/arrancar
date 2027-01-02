import type { Conciliatoria } from '../dominio/cierre/conciliatorias.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { PropositoDeSaldos } from '../../core/contratos/contabilidad.contratos.js';
import type { DependenciasDeReportes } from '../aplicacion/casos-uso/reportes/dependencias-de-reportes.js';
import type { SaldosDeUnModulo } from '../aplicacion/puertos/puertos-de-apertura.js';
import type {
  ConsultasDelAuxiliar,
  ConsultasDeSaldos,
  LineaDeLibro,
  RangoDeFechas,
  SaldoDeTercero,
  SumasSinTercero,
} from '../aplicacion/puertos/puertos-de-reportes.js';
import type { CuentaDelBalance, MovimientoDeCuenta } from '../dominio/reportes/balance-de-comprobacion.js';
import { UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { EnlacesFijos } from './dobles-de-cierre.js';

export const cuentaDeReporte = (
  id: string,
  codigo: string,
  cambios: Partial<CuentaDelBalance> = {},
): CuentaDelBalance => ({
  id,
  codigo,
  nombre: `Cuenta ${codigo}`,
  padreId: null,
  nivel: 1,
  esDeDetalle: true,
  ...cambios,
});

export const lineaDeLibro = (cambios: Partial<LineaDeLibro>): LineaDeLibro => ({
  cuentaId: 'caja',
  partidaId: 'partida-1',
  numero: 1,
  numeroDeDiario: null,
  fecha: '2026-01-10',
  tipo: 'diario',
  glosa: 'Una partida',
  descripcion: null,
  debeCentavos: 0,
  haberCentavos: 0,
  terceroId: null,
  ...cambios,
});

/** Saldos y líneas fijos; guarda el rango con que se le preguntó. */
export class SaldosFijos implements ConsultasDeSaldos {
  cuentasDeLaEmpresa: CuentaDelBalance[] = [];
  movimientosFijos: MovimientoDeCuenta[] = [];
  lineasFijas: LineaDeLibro[] = [];
  mayorAFecha = new Map<string, number>();
  ultimoRango: RangoDeFechas | null = null;

  async cuentas() {
    return this.cuentasDeLaEmpresa;
  }

  ejerciciosCerrados: number[] = [];
  /** El ejercicio cuyo cierre se pidió dejar fuera. */
  sinCierreDe: number | undefined;

  /** La partida de cierre lleva fecha 31 de diciembre. */
  async ejercicioCerrado(corte: string) {
    return corte.endsWith('-12-31') && this.ejerciciosCerrados.includes(Number(corte.slice(0, 4)));
  }

  async movimientos(datos: { rango: RangoDeFechas; cuentaIds?: readonly string[]; sinCierreDelEjercicio?: number }) {
    this.ultimoRango = datos.rango;
    this.sinCierreDe = datos.sinCierreDelEjercicio;
    return this.movimientosFijos.filter(({ cuentaId }) => !datos.cuentaIds || datos.cuentaIds.includes(cuentaId));
  }

  async lineas(datos: { cuentaIds: readonly string[]; tope: number }) {
    return this.lineasFijas.filter(({ cuentaId }) => datos.cuentaIds.includes(cuentaId)).slice(0, datos.tope + 1);
  }

  async saldoAFecha() {
    return this.mayorAFecha;
  }

  conciliatoriasFijas: Conciliatoria[] = [];

  async conciliatorias() {
    return this.conciliatoriasFijas;
  }
}

export class AuxiliarFijo implements ConsultasDelAuxiliar {
  saldosFijos: SaldoDeTercero[] = [];
  lineasFijas: LineaDeLibro[] = [];

  pide = false;
  sumasSinTercero: SumasSinTercero = {
    inicialCentavos: 0,
    debeCentavos: 0,
    haberCentavos: 0,
    movidoAntesCentavos: 0,
    porAsignar: true,
  };
  lineasSinTerceroFijas: LineaDeLibro[] = [];

  async pideTercero() {
    return this.pide;
  }

  async sinTercero() {
    return this.sumasSinTercero;
  }

  async lineasSinTercero(datos: { tope: number }) {
    return this.lineasSinTerceroFijas.slice(0, datos.tope + 1);
  }

  async saldos(datos: { terceroId?: string }) {
    return this.saldosFijos.filter(({ terceroId }) => !datos.terceroId || terceroId === datos.terceroId);
  }

  async lineas(datos: { terceroIds: readonly string[] }) {
    return this.lineasFijas.filter(({ terceroId }) => terceroId !== null && datos.terceroIds.includes(terceroId));
  }
}

/** Lo que dicen los módulos al preguntarles por sus saldos. */
export class ModulosQueResponden {
  respuestas: SaldosDeUnModulo[] = [];
  ultimaPregunta: { fecha: string; proposito: PropositoDeSaldos } | null = null;

  async preguntar(_operador: Operador, datos: { fecha: string; proposito: PropositoDeSaldos }) {
    this.ultimaPregunta = datos;
    return this.respuestas;
  }
}

/** Sin hechos, sin inicio y con la carga abierta. */
const hechosSinPartidaVacios = (): Pick<DependenciasDeReportes, 'hechosSinPartida' | 'inicios' | 'cargaInicial'> => ({
  hechosSinPartida: {
    listar: async () => ({ elementos: [], total: 0, esperanLaApertura: 0 }),
    saldosDeBodegaAntesDe: async () => 0,
  },
  inicios: { obtener: async () => null } as unknown as DependenciasDeReportes['inicios'],
  cargaInicial: { obtener: async () => ({ fechaDeInicio: null, cerrada: false }) },
});

/** Las dependencias de los reportes con dobles en memoria; lo que no se usa en la prueba queda vacío. */
export function armarDependenciasDeReportes() {
  const saldos = new SaldosFijos();
  const auxiliar = new AuxiliarFijo();
  const modulos = new ModulosQueResponden();
  const enlaces = new EnlacesFijos();
  const dependencias: DependenciasDeReportes = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    diario: {
      listar: async () => ({ partidas: [], total: 0, debe: '0.00', haber: '0.00' }),
      contarLineas: async () => 0,
    },
    saldos,
    auxiliar,
    ...hechosSinPartidaVacios(),
    origenes: { listar: async () => ({ elementos: [], total: 0 }) },
    modulos,
    enlaces,
    nombresDeEventos: [],
  };
  return { dependencias, saldos, auxiliar, modulos, enlaces };
}
