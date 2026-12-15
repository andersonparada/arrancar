import type { ConfiguracionDeRenta, CosechadoParaRenta } from '../aplicacion/puertos/renta-en-especie.js';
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

/** La política de renta que cada prueba fije; por omisión, los valores predeterminados de la configuración. */
export class ConfiguracionDeRentaFija implements ConfiguracionDeRenta {
  constructor(
    public politicaActual: PoliticaDeRenta = {
      fechaContable: 'ultimo_dia',
      topePorCosecha: 'por_temporada',
      porcentaje: 'a_la_cosecha',
      fueraDeLaVidaDelCiclo: 'bloquear',
      articuloDistinto: 'avisar',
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
}
