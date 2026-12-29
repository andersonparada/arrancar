import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  LineaDeSaldoDeAuxiliar,
  PropositoDeSaldos,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import { saldosDeClientes, type SaldoDeClienteParaContabilidad } from '../../../dominio/saldos-para-contabilidad.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';
import type { ConsultasDeReportesDeCartera } from '../../puertos/puertos-de-reportes-de-cartera.js';
import type { TercerosDeClientes } from '../../puertos/puertos-de-saldos-para-contabilidad.js';
import type { VentasSinFactura } from '../../puertos/puertos-de-ventas-sin-factura.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Pregunta {
  fecha: string;
  proposito: PropositoDeSaldos;
}

interface Dependencias {
  guardia: GuardiaDeFunciones;
  cartera: Pick<ConsultasDeReportesDeCartera, 'carteraAl'>;
  terceros: TercerosDeClientes;
  dinero: Pick<DineroGuardado, 'saldosAl' | 'porConcepto'>;
  sinFactura: VentasSinFactura;
}

/** Antes de cualquier fecha posible: para saber si alguna vez hubo dinero guardado. */
const DESDE_SIEMPRE = '1900-01-01';

const ETIQUETAS = { clientes: 'Clientes', anticipos_de_clientes: 'Anticipos de clientes' } as const;

const enCero = (rol: LineaDeSaldoDeAuxiliar['rol'], etiqueta: string): LineaDeSaldoDeAuxiliar => ({
  ...{ rol, llave: null, terceroId: null, montoCentavos: 0, etiqueta },
});

function lineasDeClientes(
  saldos: readonly SaldoDeClienteParaContabilidad[],
  terceros: ReadonlyMap<string, string>,
): LineaDeSaldoDeAuxiliar[] {
  return saldos.map(({ rol, clienteId, clienteNombre, montoCentavos }) => ({
    ...{ rol, llave: null, montoCentavos, terceroId: terceros.get(clienteId) ?? null },
    etiqueta: `${ETIQUETAS[rol]}: ${clienteNombre}`,
  }));
}

/** En la cuadratura, sin saldos, informa cero: así lo que quede en la cuenta también se ve. */
function enCeroLosQueFaltan(lineas: readonly LineaDeSaldoDeAuxiliar[]): LineaDeSaldoDeAuxiliar[] {
  return (['clientes', 'anticipos_de_clientes'] as const)
    .filter((rol) => !lineas.some((linea) => linea.rol === rol))
    .map((rol) => enCero(rol, ETIQUETAS[rol]));
}

/** El efectivo que ya estaba guardado al empezar no va en la apertura: entra con el conteo del primer día. */
const avisoDelGuardado = (centavos: number): string[] =>
  centavos === 0
    ? []
    : [
        `Hay Q${deCentavos(centavos)} de dinero guardado de antes del inicio que no entra en la apertura: ` +
          'el contador lo asienta a mano contra la puente de apertura.',
      ];

/**
 * Responde `contabilidad.saldos_de_auxiliares` con lo que deben los clientes y lo que tienen a favor y, solo en la
 * cuadratura, el dinero cobrado que sigue guardado.
 */
export class ResponderSaldosDeAuxiliaresDeVentas extends CasoDeUsoConFuncion<Pregunta, SaldosDeAuxiliares> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, { fecha, proposito }: Pregunta): Promise<SaldosDeAuxiliares> {
    const lineas = await this.deClientes(fecha);
    const nombreDelModulo = 'Ventas y cobros';
    const { efectivoCentavos, chequesCentavos } = await this.dependencias.dinero.saldosAl(fecha);
    const guardado = efectivoCentavos + chequesCentavos;
    if (proposito === 'apertura') return { nombreDelModulo, lineas, pendientes: avisoDelGuardado(guardado) };
    const todas = [
      ...lineas,
      ...enCeroLosQueFaltan(lineas),
      ...(await this.porFacturar(fecha)),
      ...(await this.delDinero(fecha, guardado)),
    ];
    return { nombreDelModulo, lineas: todas, pendientes: [] };
  }

  private async deClientes(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const { cartera, terceros } = this.dependencias;
    const saldos = saldosDeClientes(await cartera.carteraAl(fecha));
    return lineasDeClientes(saldos, await terceros.de(saldos.map(({ clienteId }) => clienteId)));
  }

  /** Solo en la cuadratura y solo si la empresa certifica desde la venta; sin saldos, cero. */
  private async porFacturar(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const { sinFactura, terceros } = this.dependencias;
    const saldos = await sinFactura.porFacturarAl(fecha);
    if (saldos === null) return [];
    const etiqueta = 'Clientes por facturar';
    if (saldos.length === 0) return [enCero('clientes_por_facturar', etiqueta)];
    const deTercero = await terceros.de(saldos.map(({ clienteId }) => clienteId));
    return saldos.map(({ clienteId, nombreDelCliente, montoCentavos }) => ({
      ...{ rol: 'clientes_por_facturar' as const, llave: null, montoCentavos },
      terceroId: deTercero.get(clienteId) ?? null,
      etiqueta: `${etiqueta}: ${nombreDelCliente}`,
    }));
  }

  /** Quien nunca guardó dinero (vende con caja) no informa la línea: su efectivo está en los turnos. */
  private async delDinero(fecha: string, centavos: number): Promise<LineaDeSaldoDeAuxiliar[]> {
    const movimientos = await this.dependencias.dinero.porConcepto({ desde: DESDE_SIEMPRE, hasta: fecha });
    if (movimientos.length === 0) return [];
    return [{ ...enCero('valores_por_depositar', 'Dinero guardado'), montoCentavos: centavos }];
  }
}
