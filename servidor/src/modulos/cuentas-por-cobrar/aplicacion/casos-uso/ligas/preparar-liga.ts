import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  LigaPreparada,
  PeticionDeLiga,
  VentaLigada,
} from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { exigirVentasDelDia } from '../../../dominio/factura-del-dia.js';
import { exigirVentasLigables, VentaNoSePuedeLigar } from '../../../dominio/liga-de-factura.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { pagosDelEvento } from '../../apoyo/ventas/pagos-de-los-eventos.js';
import type { LimiteDeLaVentaMenor } from './buscar-ventas-por-ligar.js';
import type { RepositorioDeLigas, VentaParaLigar } from '../../puertos/puertos-de-ligas.js';
import type { ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  ligas: RepositorioDeLigas;
  paraVender: ConsultasParaVender;
  limite: LimiteDeLaVentaMenor;
}

const ultimaAnulacion = (ventas: readonly VentaParaLigar[]): string | null =>
  ventas
    .flatMap(({ soltadaEl }) => (soltadaEl ? [soltadaEl] : []))
    .sort()
    .at(-1) ?? null;

const datosDe = (venta: VentaParaLigar & { oculta: boolean }): Omit<VentaLigada, 'pagos'> => {
  const { ventaId, numero, fecha, totalCentavos, inscrita, regimenIva, condicion, lineas, oculta } = venta;
  return { ventaId, numero, fecha, totalCentavos, inscrita, regimenIva, condicion, lineas, oculta };
};

/** Bloquea las ventas que se van a ligar, comprueba que caben en una misma factura y dice qué cargos sustituye. */
export class PrepararLiga extends CasoDeUsoConFuncion<PeticionDeLiga, LigaPreparada> {
  readonly requisito = exento('Ligar una venta de contado no usa la cartera; la fiada la exige quien recibe el cargo');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, VentaNoSePuedeLigar */
  protected async correr(operador: Operador, peticion: PeticionDeLiga): Promise<LigaPreparada> {
    const ventas = await this.bloquear(peticion.ventaIds);
    const visibles = await this.dependencias.ligas.visibles(ventas.map(({ ventaId }) => ventaId));
    const conSuAlcance = ventas.map((venta) => ({ ...venta, oculta: !visibles.has(venta.ventaId) }));
    if (peticion.delDia) return this.facturaDelDia(operador, conSuAlcance, peticion);
    exigirVentasLigables(conSuAlcance, peticion);
    return {
      ventas: await unoPorUno(conSuAlcance, (venta) => this.ligada(venta)),
      cargoIds: ventas.flatMap(({ cargoId }) => (cargoId ? [cargoId] : [])),
      serviciosSinCobrar: ventas.some((v) => v.conSaldo && v.lineas.some(({ tipo }) => tipo === 'servicio')),
      soltadaEl: ultimaAnulacion(ventas),
    };
  }

  /** No sustituye cargos ni consulta los pagos: cada comprobante sigue vivo con su cliente (D1-i). */
  private async facturaDelDia(
    operador: Operador,
    ventas: readonly (VentaParaLigar & { oculta: boolean })[],
    { fecha, delDia }: PeticionDeLiga,
  ): Promise<LigaPreparada> {
    const tope = await this.dependencias.limite.vigencias(operador);
    const cubiertas = exigirVentasDelDia(ventas, { fecha, tope, ...delDia! });
    return {
      ventas: ventas.map((venta) => ({ ...datosDe(venta), pagos: [] })),
      cargoIds: [],
      serviciosSinCobrar: false,
      delDia: cubiertas,
      soltadaEl: ultimaAnulacion(ventas),
    };
  }

  /** Varias se eligen de lo que el usuario ve; una sola puede ser la de otra caja que coincidió con la factura. */
  private async bloquear(ventaIds: readonly string[]): Promise<VentaParaLigar[]> {
    const { ligas } = this.dependencias;
    const ids = [...new Set(ventaIds)];
    const ventas = await ligas.paraLigar(ids);
    if (ventas.length !== ids.length) throw new RecursoNoEncontrado('La venta');
    if (ids.length > 1 && (await ligas.visibles(ids)).size !== ids.length) {
      throw new VentaNoSePuedeLigar('Solo puede juntar ventas de las cajas que usted ve.');
    }
    return ventas;
  }

  private async ligada(venta: VentaParaLigar & { oculta: boolean }): Promise<VentaLigada> {
    const recibos = venta.pagos.flatMap(({ id, cobroId, montoCentavos }) =>
      cobroId ? [{ pagoId: id, cobroId, montoCentavos, destinoDelDinero: 'caja' as const }] : [],
    );
    const pagos = await pagosDelEvento(this.dependencias.paraVender, {
      pagos: venta.pagos,
      recibos,
      esDirecta: venta.esDirecta,
    });
    return { ...datosDe(venta), pagos };
  }
}
