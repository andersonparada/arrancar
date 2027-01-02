import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  LigaPreparada,
  PeticionDeLiga,
  VentaLigada,
} from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { exigirVentasDelDia, topeDeVentaMenorEn, type TopeDeVentaMenor } from '../../../dominio/factura-del-dia.js';
import { diasEntre } from '../../../dominio/vencimiento.js';
import { esLaMismaFactura, exigirVentasLigables, VentaNoSePuedeLigar } from '../../../dominio/liga-de-factura.js';
import { FacturaYaRegistrada } from '../../errores-de-ventas.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { pagosDelEvento } from '../../apoyo/ventas/pagos-de-los-eventos.js';
import type { LimiteDeLaVentaMenor } from './buscar-ventas-por-ligar.js';
import type { RepositorioDeLigas, VentaParaLigar } from '../../puertos/puertos-de-ligas.js';
import type { ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';

/** Tope técnico: una factura se hace a lo sumo unas semanas después de sus ventas. */
const DIAS_QUE_SE_REVISAN = 62;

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

/**
 * Si alguna venta ya lleva esta misma factura (se registró por otro lado), se dice eso y no que es de otra. De una venta
 * que no se ve no se ofrece abrirla.
 * @throws FacturaYaRegistrada
 */
function exigirQueNoEsteRegistrada(
  ventas: readonly (VentaParaLigar & { oculta: boolean })[],
  factura: PeticionDeLiga['factura'],
): void {
  if (!factura) return;
  const venta = ventas.find(({ ligadaA }) => ligadaA && esLaMismaFactura(ligadaA, factura));
  if (!venta) return;
  const conVenta = venta.oculta ? '' : `, con la venta n.º ${venta.numero}`;
  throw new FacturaYaRegistrada(venta.ligadaA!.documentoId, {
    mensaje: `La factura ${factura.serie}-${factura.numero} ya quedó registrada${conVenta}: no la registre otra vez.`,
    ...(!venta.oculta && { ventaId: venta.ventaId }),
  });
}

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
    exigirQueNoEsteRegistrada(conSuAlcance, peticion.factura);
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
      delDia: { ...cubiertas, deOtraCaja: await this.deOtraCaja(ventas, { ...cubiertas, fecha, tope }) },
      soltadaEl: ultimaAnulacion(ventas),
    };
  }

  /** Entre los días que cubre, y desde el primero hasta la factura: sin ver esas cajas no hay diferencia que valga. */
  private async deOtraCaja(
    ventas: readonly VentaParaLigar[],
    { desde, hasta, fecha, tope }: { desde: string; hasta: string; fecha: string; tope: TopeDeVentaMenor },
  ) {
    // Ya se comprobó que todas son del mismo establecimiento.
    const localidadId = ventas[0]?.localidadId ?? null;
    const dias = Array.from({ length: diasEntre(desde, fecha) + 1 }, (_, i) => sumarDias(desde, i));
    const filas = await this.dependencias.ligas.deVariosDias(
      dias.slice(0, DIAS_QUE_SE_REVISAN).flatMap((dia) => {
        const limiteCentavos = topeDeVentaMenorEn(tope, dia);
        return limiteCentavos === null ? [] : [{ dia, limiteCentavos }];
      }),
    );
    const ocultas = filas.filter((f) => !f.visible && f.entra && f.marcada && f.localidadId === localidadId);
    return { entreLasVentas: ocultas.some(({ dia }) => dia <= hasta), hastaLaFactura: ocultas.length > 0 };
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
