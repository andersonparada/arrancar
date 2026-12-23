import { CargaInicialDePrueba } from './dobles-de-activos.js';
import {
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeReportes } from '../aplicacion/casos-uso/reportes/dependencias-de-reportes.js';
import type {
  ConsultasDeReportes,
  CriteriosDeActivos,
  FilaDeActivoParaReporte,
  MovimientoDeActivo,
  TipoDeMovimiento,
} from '../aplicacion/puertos/consultas-de-reportes.js';
import type { CuotaParaReporte } from '../dominio/reportes/totales-de-cuotas.js';

export const operadorDeReportes = operadorDePrueba();

/** Un activo de una pick-up en uso y entregada; cada prueba cambia lo que le importa. */
export function activoDeReporte(cambios: Partial<FilaDeActivoParaReporte> = {}): FilaDeActivoParaReporte {
  return {
    ...{ id: 'a1', codigo: 'AF-0001', descripcion: 'Pick-up', claseId: 'vehiculos', claseNombre: 'Vehículos' },
    ...{ tipoDeRegistro: 'activo', estado: 'en_uso', marca: null, modelo: null, numeroDeSerie: null, placa: null },
    ...{ cantidad: 1, enBodega: false, ocioso: false, altaConjuntaId: null },
    ...{ fechaDeAdquisicion: '2026-01-10', fechaDeInicioDeUso: '2026-01-15', fechaDeBaja: null },
    ...{ documentoDeOrigen: null, proveedor: null, localidadNombre: 'Finca', departamentoNombre: null },
    ...{ responsable: 'Juan Pérez', responsableUsuarioId: null, valorResidualCentavos: 0 },
    ...{ costoCentavos: 25_000_000, baseFiscalCentavos: 25_000_000 },
    ...{ acumuladaContableCentavos: 3_750_000, acumuladaFiscalCentavos: 5_000_000 },
    ...{ enBodegaDesde: '2026-01-15', ultimoTraslado: '2026-02-01' },
    ...cambios,
  };
}

/** Las lecturas de los reportes con lo que la prueba ponga; guarda con qué criterios se las pidieron. */
export class ConsultasDeReportesEnMemoria implements ConsultasDeReportes {
  filas: FilaDeActivoParaReporte[] = [];
  cuotasGuardadas: CuotaParaReporte[] = [];
  movimientosGuardados: MovimientoDeActivo[] = [];
  regimen: string | null = null;
  mesDeCarga: string | null = null;
  readonly criterios: CriteriosDeActivos[] = [];

  async activos(criterios: CriteriosDeActivos): Promise<FilaDeActivoParaReporte[]> {
    this.criterios.push(criterios);
    return this.filas.filter((fila) => !criterios.estado || fila.estado === criterios.estado);
  }

  async cuotas(): Promise<CuotaParaReporte[]> {
    return this.cuotasGuardadas;
  }

  async movimientos(_periodo: { desde: string; hasta: string }, tipo?: TipoDeMovimiento) {
    return this.movimientosGuardados.filter((movimiento) => !tipo || movimiento.tipo === tipo);
  }

  async regimenDelCierre(): Promise<string | null> {
    return this.regimen;
  }

  async mesDeLaCargaInicial(): Promise<string | null> {
    return this.mesDeCarga;
  }
}

/** Los reportes con el último mes cerrado, los meses de aviso y el nombre de la responsiva que se pidan. */
export function armarReportes(
  ultimoMesCerrado: string | null = '2026-09-01',
  primerMesCerrado: string | null = '2025-01-01',
) {
  const consultas = new ConsultasDeReportesEnMemoria();
  const dependencias: DependenciasDeReportes = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    reloj: new RelojFijo('2026-10-15'),
    cierres: { ultimoMesCerrado: async () => ultimoMesCerrado, primerMesCerrado: async () => primerMesCerrado },
    consultas,
    cargaInicial: new CargaInicialDePrueba({ fechaDeInicio: null, cerrada: true }),
    mesesDeBodega: { paraEmpresa: async () => 6 },
    nombreDeResponsiva: { paraEmpresa: async () => 'Constancia de entrega' },
  };
  return { consultas, dependencias };
}
