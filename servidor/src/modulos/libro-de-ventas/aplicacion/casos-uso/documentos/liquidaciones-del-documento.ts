import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import {
  esClaseDeContado,
  esClaseSinDinero,
  type ClaseDeLiquidacion,
} from '../../../dominio/liquidacion/clases-de-liquidacion.js';
import {
  CompensacionVaEnLaCartera,
  DestinoDelDineroRequerido,
  RebajaSinSaldoSinCartera,
} from '../../../dominio/liquidacion/errores-de-liquidacion.js';
import {
  armarLiquidacionesDeAnulacion,
  saldoPendienteSinCartera,
  type EleccionDeAnulacion,
} from '../../../dominio/liquidacion/liquidacion-de-anulacion.js';
import {
  armarLiquidaciones,
  type EntradaDeLiquidacion,
  type LiquidacionDeDocumento,
} from '../../../dominio/liquidacion/liquidacion-de-documento.js';
import { claseDeDocumento } from '../../../dominio/tipos-de-documento.js';
import type { DocumentoDeVentaFichaDto } from '../../dto/documento-de-venta.dto.js';
import type { PeticionDeAnulacionDeVenta, SolicitudDeLiquidacion } from '../../dto/solicitud-de-documento.js';
import { LiquidarSinDineroSinPermiso } from '../../errores.js';
import type {
  BajaVigente,
  BancosParaLiquidar,
  RepositorioDeLiquidaciones,
} from '../../puertos/puertos-de-liquidaciones.js';
import type { DestinosDeVenta } from '../../puertos/puertos-de-documentos.js';

const REBAJA: ClaseDeLiquidacion = 'rebaja_por_cobrar_sin_cartera';

export interface DependenciasDeLiquidaciones {
  liquidaciones: RepositorioDeLiquidaciones;
  bancos: BancosParaLiquidar;
  destinos: Pick<DestinosDeVenta, 'compensacionReemplazaALaLiquidacion'>;
}

/** Lo que el registro sabe al liquidar: lo que suman las retenciones de la transacción y si el usuario puede liquidar sin dinero. */
export interface OpcionesDeLiquidacion {
  /** Lo que pidió el usuario; sin dato, el documento queda sin liquidar. */
  pedidas: readonly SolicitudDeLiquidacion[] | null | undefined;
  retencionesCentavos: number;
  puedeLiquidarSinDinero: boolean;
  conTurno: boolean;
}

export interface ContrapartidaDeAnulacion {
  filas: LiquidacionDeDocumento[];
  resueltoPorLaCartera: BajaVigente[];
}

/** Lo cobrado de contado de un documento que carga exige decir qué se hace con el dinero. */
function exigirDestinoDelContado(registradas: readonly LiquidacionDeDocumento[], esAbono: boolean): void {
  if (!esAbono && registradas.some((fila) => esClaseDeContado(fila.clase))) throw new DestinoDelDineroRequerido();
}

const aEntrada = (pedida: SolicitudDeLiquidacion): EntradaDeLiquidacion => ({
  clase: pedida.clase,
  monto: aCentavos(pedida.monto),
  cuentaBancariaId: pedida.cuentaBancariaId ?? null,
  referencia: pedida.referencia ?? null,
  motivoSinContraprestacion: pedida.motivoSinContraprestacion ?? null,
  motivo: pedida.motivo ?? null,
});

const aEleccion = (pedida: NonNullable<PeticionDeAnulacionDeVenta['liquidacion']>): EleccionDeAnulacion => ({
  destinoDelDinero: pedida.destinoDelDinero,
  cuentaBancariaId: pedida.cuentaBancariaId ?? null,
  referencia: pedida.referencia ?? null,
});

/**
 * Cómo se liquida un documento sin destino y qué se escribe al anularlo (`docs/modulos/diseno-ventas-y-caja.md`
 * §24.10-L): arma y valida con el dominio, comprueba que la cuenta bancaria sea de la empresa y que la rebaja de una
 * nota alcance, y guarda las filas dentro de la transacción del documento.
 */
export class LiquidacionesDelDocumento {
  constructor(private readonly dependencias: DependenciasDeLiquidaciones) {}

  /**
   * Las liquidaciones de un documento recién armado, ya validadas y sin guardar; sin pedidas, ninguna.
   * @throws las del dominio de la liquidación, LiquidarSinDineroSinPermiso y RecursoNoEncontrado (la cuenta).
   */
  async armar(
    operador: Operador,
    documento: DocumentoDeVenta,
    opciones: OpcionesDeLiquidacion,
  ): Promise<LiquidacionDeDocumento[]> {
    const { pedidas } = opciones;
    if (!pedidas?.length) return [];
    const tieneBancos = await this.dependencias.bancos.estaActivo(operador);
    const aLiquidar = { ...documento, total: documento.totales.total };
    const contexto = { retencionesCentavos: opciones.retencionesCentavos, tieneBancos, conTurno: opciones.conTurno };
    const liquidaciones = armarLiquidaciones(aLiquidar, pedidas.map(aEntrada), contexto);
    if (liquidaciones.some((l) => esClaseSinDinero(l.clase)) && !opciones.puedeLiquidarSinDinero) {
      throw new LiquidarSinDineroSinPermiso();
    }
    await this.exigirQueNoSeCompenseAqui(operador, liquidaciones);
    await this.exigirLasCuentas(liquidaciones);
    this.exigirFacturaDeLaRebaja(documento, liquidaciones);
    return liquidaciones;
  }

  private async exigirQueNoSeCompenseAqui(operador: Operador, liquidaciones: readonly LiquidacionDeDocumento[]) {
    if (!liquidaciones.some(({ clase }) => clase === 'compensacion')) return;
    if (await this.dependencias.destinos.compensacionReemplazaALaLiquidacion(operador)) {
      throw new CompensacionVaEnLaCartera();
    }
  }

  async guardar(liquidaciones: readonly LiquidacionDeDocumento[]): Promise<void> {
    if (liquidaciones.length > 0) await this.dependencias.liquidaciones.agregar(liquidaciones);
  }

  /**
   * La contrapartida de la anulación de un documento (sin guardar) y lo que de él resuelve la cartera porque ya entró a
   * ella. `eleccion` solo cuenta si el documento se cobró de contado, y entonces es obligatoria, salvo con `sinElegir`
   * (reflejar la anulación de la SAT): lo recibido queda «por clasificar».
   * @throws DestinoDelDineroRequerido, EleccionDeAnulacionInvalida, CuentaBancariaRequerida, RecursoNoEncontrado (la cuenta).
   */
  async alAnular(
    operador: Operador,
    ficha: DocumentoDeVentaFichaDto,
    { pedida, sinElegir = false }: { pedida: PeticionDeAnulacionDeVenta['liquidacion']; sinElegir?: boolean },
  ): Promise<ContrapartidaDeAnulacion> {
    const { liquidaciones, bancos } = this.dependencias;
    const registradas = await liquidaciones.delDocumento(ficha.id);
    if (registradas.length === 0) return { filas: [], resueltoPorLaCartera: [] };
    const esAbono = claseDeDocumento(ficha.tipo) === 'abono';
    if (!pedida && !sinElegir) exigirDestinoDelContado(registradas, esAbono);
    const resueltoPorLaCartera = await liquidaciones.bajasVigentes(ficha.id);
    const aFavor = resueltoPorLaCartera.find(({ clase }) => clase === 'saldo_a_favor_sin_cartera');
    const filas = armarLiquidacionesDeAnulacion(registradas, {
      eleccion: pedida ? aEleccion(pedida) : null,
      saldoPendienteSinCartera: await this.saldoPendiente(ficha.id, registradas),
      bajasDeSaldoAFavor: aFavor?.montoCentavos ?? 0,
      tieneBancos: await bancos.estaActivo(operador),
      esAbono,
    });
    await this.exigirLasCuentas(filas);
    return { filas, resueltoPorLaCartera };
  }

  /** Lo que aún se debe de «Clientes sin auxiliar» en el documento; solo se calcula si lo tuvo. */
  private async saldoPendiente(documentoId: string, registradas: readonly LiquidacionDeDocumento[]): Promise<number> {
    if (!registradas.some((fila) => fila.clase === 'por_cobrar_sin_cartera')) return 0;
    return saldoPendienteSinCartera(await this.dependencias.liquidaciones.componentesDelSaldo(documentoId));
  }

  private async exigirLasCuentas(liquidaciones: readonly LiquidacionDeDocumento[]): Promise<void> {
    for (const { cuentaBancariaId } of liquidaciones) {
      if (cuentaBancariaId === null) continue;
      if (!(await this.dependencias.bancos.cuentaExiste(cuentaBancariaId))) {
        throw new RecursoNoEncontrado('La cuenta bancaria');
      }
    }
  }

  /**
   * Una nota que rebaja «Clientes sin auxiliar» necesita que su factura tenga esa clase y que alcance. Se llama con la
   * nota ya guardada y las retenciones de la factura ya ajustadas por ella: el saldo que queda no puede ser negativo.
   * @throws RebajaSinSaldoSinCartera
   */
  async exigirQueLaRebajaAlcance(
    documento: DocumentoDeVenta,
    liquidaciones: readonly LiquidacionDeDocumento[],
  ): Promise<void> {
    if (!liquidaciones.some(({ clase }) => clase === REBAJA)) return;
    const componentes = await this.dependencias.liquidaciones.componentesDelSaldo(documento.documentoAfectadoId!);
    if (componentes.porCobrar === 0 || saldoPendienteSinCartera(componentes) < 0) {
      throw new RebajaSinSaldoSinCartera();
    }
  }

  private exigirFacturaDeLaRebaja(documento: DocumentoDeVenta, liquidaciones: readonly LiquidacionDeDocumento[]): void {
    const rebaja = liquidaciones.some(({ clase }) => clase === REBAJA);
    if (rebaja && documento.documentoAfectadoId === null) throw new RebajaSinSaldoSinCartera();
  }
}
