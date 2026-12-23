import type { ConfiguracionDeRenta, CosechadoParaRenta } from '../aplicacion/puertos/renta-en-especie.js';
import type { CosechaDelDia } from '../dominio/cosechas-por-contrato.js';
import type { RenglonCosechado } from '../dominio/lo-cosechado.js';
import type { PapelDeProducto } from '../dominio/productos-de-cultivo.js';
import { ultimoArticuloEntregado } from '../dominio/ultima-renta-entregada.js';
import type { Asignacion } from '../dominio/asignacion.js';
import type { Ciclo } from '../dominio/ciclo.js';
import type { PoliticaDeRenta } from '../dominio/politica-de-renta.js';
import type { RentaDelContrato } from '../dominio/vida-de-renta.js';

type PropiedadesDeAsignacion = ReturnType<Asignacion['instantanea']>;
type Propiedades = ReturnType<Ciclo['instantanea']>;

const desde = (ciclo?: Propiedades): string | null =>
  ciclo ? (ciclo.fechaDeSiembra ?? ciclo.fechaDeSiembraPlaneada) : null;
const hasta = (ciclo?: Propiedades): string | null =>
  ciclo ? (ciclo.fechaDeCierre ?? ciclo.fechaDeCosechaEsperada) : null;

function aRentaDelContrato(p: PropiedadesDeAsignacion, ciclo?: Propiedades): RentaDelContrato {
  const { mes = '', cantidad = '0', articuloId = '' } = p.renta ?? {};
  const parcelasDelCiclo = ciclo ? ciclo.parcelas.map(({ parcelaId }) => parcelaId) : [];
  return { cicloId: p.cicloId, mes, cantidad, articuloId, desde: desde(ciclo), hasta: hasta(ciclo), parcelasDelCiclo };
}

/** Las rentas vigentes de un contrato en memoria, con las fechas y parcelas de sus ciclos conocidos. */
export function rentasEnMemoria(entrada: {
  asignaciones: readonly Asignacion[];
  ciclos: readonly Ciclo[];
  contratoId: string;
}): RentaDelContrato[] {
  return entrada.asignaciones
    .map((asignacion) => asignacion.instantanea())
    .filter((p) => p.estado === 'vigente' && p.renta?.contratoId === entrada.contratoId)
    .map((p) => aRentaDelContrato(p, entrada.ciclos.find((c) => c.id.valor === p.cicloId)?.instantanea()));
}

/** El artículo de la última renta del contrato entre las asignaciones en memoria. */
export const ultimoEnMemoria = (entrada: Parameters<typeof rentasEnMemoria>[0]): string | null =>
  ultimoArticuloEntregado(
    rentasEnMemoria(entrada).map(({ cicloId, articuloId, mes, cantidad }) => ({
      ...{ cicloId, articuloId, cantidad, fecha: mes },
      ...{ delCierre: false, registradaEn: new Date(0) },
    })),
  );

/** La política de renta que cada prueba fije; por omisión, los valores predeterminados de la configuración. */
export class ConfiguracionDeRentaFija implements ConfiguracionDeRenta {
  constructor(
    public politicaActual: PoliticaDeRenta = {
      fechaContable: 'ultimo_dia',
      topePorCosecha: 'por_temporada',
      porcentaje: 'a_la_cosecha',
      fueraDeLaVidaDelCiclo: 'bloquear',
      articuloDistinto: 'avisar',
      diasParaDevengoAntiguo: 90,
      ajusteAlCerrar: 'automatico',
    },
  ) {}

  async politica(): Promise<PoliticaDeRenta> {
    return this.politicaActual;
  }
}

/** Lo cosechado que cada prueba fije; por omisión, el ciclo no tiene cosechas. */
export class CosechadoFijo implements CosechadoParaRenta {
  constructor(public cosechado: string | null = null) {}

  async hayCosechas(): Promise<boolean> {
    return this.cosechado !== null;
  }

  async delArticulo(): Promise<string | null> {
    return this.cosechado;
  }

  /** Por omisión todo lo cosechado cae el 15 de septiembre de 2026; una prueba puede fijar los días. */
  dias: CosechaDelDia[] | null = null;
  /** Los días de cada artículo; con esto, lo que no esté no se cosechó. */
  porArticulo: Map<string, CosechaDelDia[]> | null = null;

  async porFecha(entrada?: { articuloId: string }): Promise<CosechaDelDia[]> {
    if (this.porArticulo) return this.porArticulo.get(entrada?.articuloId ?? '') ?? [];
    if (this.dias) return this.dias;
    return this.cosechado === null ? [] : [{ fecha: '2026-09-15', cantidad: this.cosechado }];
  }

  /** El artículo de lo cosechado cuando no se dice por artículo. */
  articulo = 'articulo-maiz';
  /** El papel con que se cosechó cada artículo; sin él, principal. */
  papeles = new Map<string, PapelDeProducto>();

  async delCiclo(): Promise<RenglonCosechado[]> {
    const porArticulo = this.porArticulo ?? new Map([[this.articulo, await this.porFecha()]]);
    return [...porArticulo].flatMap(([articuloId, dias]) =>
      dias.map((dia) => ({ ...dia, articuloId, papel: this.papeles.get(articuloId) ?? 'principal' })),
    );
  }
}
