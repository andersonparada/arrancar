import { calcularMerma, exigeDictamen } from '../../../dominio/merma.js';
import type { CalculoDeMerma, LecturaDeMerma, RepositorioDeCalculosDeMerma } from '../../puertos/calculos-de-merma.js';
import type { RegimenesDeLaEmpresa } from '../../puertos/margenes-de-merma.js';

export interface MermaCalculada {
  calculos: CalculoDeMerma[];
  /** Lo que se permite separar de cada artículo, en diezmilésimas. */
  permitido: Map<string, bigint>;
}

/** Calcula la merma normal de un conteo y la vuelve a calcular antes de aprobar su ajuste (INV-MERMA). */
export class CalculadorDeMerma {
  constructor(
    readonly repositorio: RepositorioDeCalculosDeMerma,
    private readonly regimenes: RegimenesDeLaEmpresa,
  ) {}

  async alCerrar(conteoId: string, fecha: string): Promise<MermaCalculada> {
    return this.calcular(await this.repositorio.delConteo(conteoId), fecha);
  }

  /** Nulo si el ajuste no tiene ningún artículo con porcentaje. Los ajustes pendientes solo cuentan al cerrar. */
  async alAprobar(ajusteId: string, fecha: string): Promise<MermaCalculada | null> {
    const lecturas = await this.repositorio.delAjuste(ajusteId);
    return lecturas.length === 0 ? null : this.calcular(lecturas, fecha);
  }

  private async calcular(lecturas: readonly LecturaDeMerma[], fecha: string): Promise<MermaCalculada> {
    const resultado: MermaCalculada = { calculos: [], permitido: new Map() };
    if (lecturas.length === 0) return resultado;
    const { iva, isr } = await this.regimenes.regimenesEn(fecha);
    const exige = exigeDictamen(iva, isr);
    for (const lectura of lecturas) {
      const { tope, merma, sinMermaPor } = calcularMerma(lectura, exige);
      const { articuloId, conteoAnteriorId, desde, hasta, vendido, falto } = lectura;
      const margen = { articuloDelMargenId: lectura.articuloDelMargenId!, porcentaje: lectura.porcentaje ?? '0' };
      const datos = { articuloId, conteoAnteriorId, desde, hasta, vendido, falto };
      resultado.calculos.push({ ...datos, ...margen, tope, sinMermaPor });
      resultado.permitido.set(articuloId, merma);
    }
    return resultado;
  }
}
