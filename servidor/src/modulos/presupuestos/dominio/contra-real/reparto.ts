import type {
  CuentaDeResultados,
  DatosDelReporte,
  MedidaDelLibro,
  Movimiento,
  MovimientoDeCompra,
  MovimientoDePedido,
} from './entrada.js';
import { Acumulado, sumarEn, type Meses } from './acumulado.js';

const INGRESOS = ['ingresos_ordinarios', 'otros_ingresos', 'ingresos_financieros'];
const EGRESOS = [
  'costo_de_ventas',
  'costo_de_produccion',
  'gastos_de_venta',
  'gastos_de_administracion',
  'otros_gastos',
  'gastos_financieros',
  'impuesto_sobre_la_renta',
];

/** Dónde cae lo que no tiene rubro: su medida, o el grupo propio del costo de lo vendido. */
export type GrupoSinRubro = 'ingreso' | 'gasto' | 'compra' | 'inversion' | 'costo_de_lo_vendido';

export function grupoDeCuenta({ rubroContable, naturaleza }: CuentaDeResultados): GrupoSinRubro {
  if (rubroContable === 'costo_de_ventas') return 'costo_de_lo_vendido';
  if (INGRESOS.includes(rubroContable ?? '')) return 'ingreso';
  if (EGRESOS.includes(rubroContable ?? '')) return 'gasto';
  // El diferencial cambiario y el valor razonable pueden ser ganancia o pérdida: lo dice la cuenta.
  return naturaleza === 'acreedora' ? 'ingreso' : 'gasto';
}

/** Lo sin rubro de un grupo, con cuánto aporta cada cuenta o concepto. */
export class BolsaSinRubro {
  readonly acumulado = new Acumulado();
  readonly detalle = new Map<string, { nombre: string; acumulado: Acumulado }>();
  facturadoSinContabilizar = 0;
  /** Lo pedido sin rubro, por mes. */
  readonly pedido = new Map<string, number>();

  agregar({ id, nombre }: { id: string; nombre: string }, movimiento: Movimiento): void {
    this.acumulado.agregar(movimiento);
    const parte = this.detalle.get(id) ?? { nombre, acumulado: new Acumulado() };
    parte.acumulado.agregar(movimiento);
    this.detalle.set(id, parte);
  }
}

/** Todo lo leído, repartido entre los rubros y lo que no tiene rubro. */
export class Reparto {
  private readonly rubros = new Map<string, Acumulado>();
  readonly sinRubro = new Map<GrupoSinRubro, BolsaSinRubro>();
  readonly pendiente = new Map<string, number>();
  readonly notasAnteriores = new Map<MedidaDelLibro, number>();
  /** Lo pedido de cada rubro, por mes. */
  readonly pedido = new Map<string, Map<string, number>>();

  constructor(private readonly datos: DatosDelReporte) {}

  de(rubroId: string): Acumulado {
    const acumulado = this.rubros.get(rubroId) ?? new Acumulado();
    this.rubros.set(rubroId, acumulado);
    return acumulado;
  }

  private bolsa(grupo: GrupoSinRubro): BolsaSinRubro {
    const bolsa = this.sinRubro.get(grupo) ?? new BolsaSinRubro();
    this.sinRubro.set(grupo, bolsa);
    return bolsa;
  }

  private rubroDeCuenta(cuentaId: string | null) {
    return this.datos.rubros.find((rubro) => cuentaId !== null && rubro.cuentaIds.includes(cuentaId));
  }

  private rubroDeConcepto(conceptoId: string, mide: MedidaDelLibro) {
    return this.datos.rubros.find((rubro) => rubro.mide === mide && rubro.conceptoIds.includes(conceptoId));
  }

  /** Lo de cada cuenta de resultados; sin ingreso de Contabilidad no hay nada que leer. */
  contable(): this {
    if (!this.datos.fuentes.ingreso) return this;
    const cuentas = new Map(this.datos.cuentas.map((cuenta) => [cuenta.id, cuenta]));
    for (const movimiento of this.datos.contable) {
      const cuenta = cuentas.get(movimiento.cuentaId);
      if (cuenta) this.asentar(cuenta, movimiento);
    }
    return this;
  }

  /** Los ingresos se leen Haber menos Debe; lo demás, al revés, y solo si el gasto se compara con Contabilidad. */
  private asentar(cuenta: CuentaDeResultados, movimiento: Movimiento): void {
    const rubro = this.rubroDeCuenta(cuenta.id);
    const grupo = rubro?.mide ?? grupoDeCuenta(cuenta);
    if (grupo !== 'ingreso' && this.datos.fuentes.gasto !== 'contabilidad') return;
    const centavos = grupo === 'ingreso' ? -movimiento.centavos : movimiento.centavos;
    if (rubro) this.de(rubro.id).agregar({ ...movimiento, centavos });
    else this.bolsa(grupo as GrupoSinRubro).agregar(cuenta, { ...movimiento, centavos });
  }

  compras(meses: Meses): this {
    for (const movimiento of this.datos.compras) {
      if (!meses.lista.includes(movimiento.mes)) continue;
      for (const medida of this.medidasDelMovimiento(movimiento)) {
        if (this.datos.fuentes[medida] === 'libro') this.asentarCompra({ ...movimiento, medida });
      }
    }
    return this;
  }

  /**
   * Sin Inventarios, el gasto de un concepto que lleva un rubro de compra cuenta como compra; y deja de ser gasto sin
   * rubro cuando ningún rubro de gasto lo lleva.
   */
  private medidasDelMovimiento({
    medida,
    conceptoId,
    sinMarcas,
  }: Pick<MovimientoDeCompra, 'medida' | 'conceptoId' | 'sinMarcas'>): MedidaDelLibro[] {
    const paraGuardar = !this.datos.conInventarios && sinMarcas && medida === 'gasto';
    if (!paraGuardar || !this.rubroDeConcepto(conceptoId, 'compra')) return [medida];
    return this.rubroDeConcepto(conceptoId, 'gasto') ? ['gasto', 'compra'] : ['compra'];
  }

  private asentarCompra(movimiento: MovimientoDeCompra): void {
    const { medida, conceptoId, concepto, centavos, anterior } = movimiento;
    const rubro = this.rubroDeConcepto(conceptoId, medida);
    if (anterior) sumarEn(this.notasAnteriores, medida, -centavos);
    else if (rubro) this.de(rubro.id).agregar({ ...movimiento, columna: 'mes' });
    else this.bolsa(medida).agregar({ id: conceptoId, nombre: concepto }, { ...movimiento, columna: 'mes' });
  }

  /** El rubro donde contará lo pedido cuando llegue o lo facturen. */
  rubroDelPedido({ conceptoId, cuentaId }: MovimientoDePedido, medida: MedidaDelLibro) {
    const porCuenta = medida === 'gasto' && this.datos.fuentes.gasto === 'contabilidad';
    return (porCuenta ? this.rubroDeCuenta(cuentaId) : undefined) ?? this.rubroDeConcepto(conceptoId, medida);
  }

  /** Las secciones donde cuenta algo pedido; sin Inventarios puede ser gasto, compra o las dos. */
  medidasDelPedido(movimiento: MovimientoDePedido): MedidaDelLibro[] {
    return this.medidasDelMovimiento(movimiento).filter((medida) => this.datos.fuentes[medida]);
  }

  /** Lo pedido solo cuenta en los meses del presupuesto y donde hay con qué compararlo. */
  pedidos(meses: Meses): this {
    for (const movimiento of this.datos.pedido?.movimientos ?? []) {
      if (!meses.lista.includes(movimiento.mes)) continue;
      for (const medida of this.medidasDelPedido(movimiento)) this.asentarPedido(movimiento, medida);
    }
    return this;
  }

  private asentarPedido(movimiento: MovimientoDePedido, medida: MedidaDelLibro): void {
    const rubro = this.rubroDelPedido(movimiento, medida);
    const porMes = rubro ? (this.pedido.get(rubro.id) ?? new Map<string, number>()) : this.bolsa(medida).pedido;
    if (rubro) this.pedido.set(rubro.id, porMes);
    sumarEn(porMes, movimiento.mes, movimiento.centavos);
  }

  /** Va al rubro de la cuenta a la que se contabilizará y, sin eso, al del concepto. */
  sinContabilizar(): this {
    if (this.datos.fuentes.gasto !== 'contabilidad') return this;
    for (const { cuentaId, conceptoId, centavos } of this.datos.sinContabilizar) {
      const rubro = this.rubroDeCuenta(cuentaId) ?? this.rubroDeConcepto(conceptoId, 'gasto');
      if (rubro) sumarEn(this.pendiente, rubro.id, centavos);
      else this.bolsa('gasto').facturadoSinContabilizar += centavos;
    }
    return this;
  }
}
