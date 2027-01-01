import { RelojFijo, UnidadDeTrabajoEnMemoria } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeReportes } from '../aplicacion/reportes/dependencias-de-reportes.js';
import type {
  AutorizacionDelLibroVigente,
  ConsumoPorDestino,
  DiferenciaDelCuadre,
  FaltanteEnConteo,
  FiltrosDeExistenciasValuadas,
  FiltrosDePeriodo,
  FiltrosDeRotacionALeer,
  LineaDeAjusteDelReporte,
  LineaEnTransito,
  LoteAlVencer,
  MovimientoDeRotacion,
  RenglonValuado,
  SaldoInicialDelAnio,
} from '../aplicacion/reportes/puertos-de-reportes.js';
import type { VistaDelKardex } from '../aplicacion/dto/documento.dto.js';
import type { CierreGuardado } from '../dominio/cierre/cierre-guardado.js';
import { CierresEnMemoria } from './dobles-de-cierres.js';

export const VISTA_COMPLETA: VistaDelKardex = { verCostos: true, veTodasLasBodegas: true };
export const VISTA_DE_UNA_BODEGA: VistaDelKardex = { verCostos: false, veTodasLasBodegas: false };

/** Los datos que las lecturas de los reportes devuelven en las pruebas, y lo que se les pidió. */
export class LecturasDeReportesEnMemoria {
  valuadasAlCierre: RenglonValuado[] = [];
  valuadasAlCorte: RenglonValuado[] = [];
  lotes: LoteAlVencer[] = [];
  rotacion: MovimientoDeRotacion[] = [];
  consumos: ConsumoPorDestino[] = [];
  ajustes: LineaDeAjusteDelReporte[] = [];
  diferencias: DiferenciaDelCuadre[] = [];
  faltantes: FaltanteEnConteo[] = [];
  saldosIniciales: SaldoInicialDelAnio[] = [];
  enTransito: LineaEnTransito[] = [];
  autorizacion: AutorizacionDelLibroVigente | null = null;
  pedidos = { alCierre: [] as string[], conTransito: [] as boolean[], vencenHasta: [] as string[] };

  async alCierre(periodo: string, _filtros: FiltrosDeExistenciasValuadas) {
    this.pedidos.alCierre.push(periodo);
    return this.valuadasAlCierre;
  }

  async alCorte(_filtros: FiltrosDeExistenciasValuadas, conTransito: boolean) {
    this.pedidos.conTransito.push(conTransito);
    return this.valuadasAlCorte;
  }

  async lotesQueVencenHasta(hasta: string) {
    this.pedidos.vencenHasta.push(hasta);
    return this.lotes;
  }

  async movimientosDelPeriodo(_filtros: FiltrosDeRotacionALeer) {
    return this.rotacion;
  }

  async consumosPorDestino(_filtros: FiltrosDePeriodo) {
    return this.consumos;
  }

  async lineasDeAjustes(_filtros: FiltrosDePeriodo) {
    return this.ajustes;
  }

  async faltantesEnConteos(_filtros: FiltrosDePeriodo) {
    return this.faltantes;
  }

  async saldosInicialesDelAnio(_anio: number) {
    return this.saldosIniciales;
  }

  async comprasEnTransito(_fin: string) {
    return this.enTransito;
  }

  async autorizacionVigenteAl(_fecha: string) {
    return this.autorizacion;
  }
}

export interface EscenarioDeReportes {
  dependencias: DependenciasDeReportes;
  lecturas: LecturasDeReportesEnMemoria;
  cierres: CierresEnMemoria;
}

/** Las dependencias de los reportes con todo en memoria; los días de aviso son 30. */
export function escenarioDeReportes(hoy = '2026-09-29'): EscenarioDeReportes {
  const lecturas = new LecturasDeReportesEnMemoria();
  const cierres = new CierresEnMemoria();
  const dependencias: DependenciasDeReportes = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    reloj: new RelojFijo(hoy),
    cierres,
    existenciasValuadas: lecturas,
    vencimientos: lecturas,
    rotacion: lecturas,
    consumos: lecturas,
    ajustes: lecturas,
    faltantesEnConteos: lecturas,
    cuadre: { diferencias: async () => lecturas.diferencias },
    libro: lecturas,
    correccionesDePeso: { delPeriodo: async () => [] },
    diasDeAviso: { paraEmpresa: async () => 30 },
  };
  return { dependencias, lecturas, cierres };
}

export interface RenglonDeFotoDePrueba {
  id: string;
  tipo: string;
  cantidad: string;
  valor: string;
  enTransito?: boolean;
}

const filaDeFoto = (r: RenglonDeFotoDePrueba) => ({
  articuloId: r.id,
  articuloCodigo: r.id,
  articuloNombre: `Artículo ${r.id}`,
  bodegaId: 'bodega',
  bodegaNombre: 'Bodega',
  tipoDeInventario: r.tipo,
  enTransitoInterno: r.enTransito ?? false,
  cantidad: r.cantidad,
  costoUnitario: '0.000000',
  valor: r.valor,
});

const cierreDePrueba = (periodo: string, renglones: number): CierreGuardado => ({
  periodo,
  estado: 'cerrado',
  cerradoEn: new Date('2026-07-05T00:00:00Z'),
  cerradoPor: 'usuario',
  cerradoPorNombre: null,
  reabiertoPorNombre: null,
  reabiertoEn: null,
  reabiertoPor: null,
  motivoDeReapertura: null,
  metodo: 'promedio_ponderado',
  regimenIsr: 'utilidades',
  valorTotal: 0n,
  articulosConExistencia: renglones,
});

/** Un mes cerrado con su foto: cada renglón es un artículo con su tipo, cantidad y valor. */
export function cerrarMesEnMemoria(
  cierres: CierresEnMemoria,
  periodo: string,
  renglones: readonly RenglonDeFotoDePrueba[] = [],
): void {
  cierres.cierres.set(periodo, cierreDePrueba(periodo, renglones.length));
  for (const renglon of renglones) cierres.fotos.push({ periodo, vigente: true, fila: filaDeFoto(renglon) });
}

/** Cambia algo de un cierre ya puesto (su estado, su régimen). */
export function cambiarCierreEnMemoria(cierres: CierresEnMemoria, periodo: string, cambios: Partial<CierreGuardado>) {
  cierres.cierres.set(periodo, { ...cierres.cierres.get(periodo)!, ...cambios });
}
