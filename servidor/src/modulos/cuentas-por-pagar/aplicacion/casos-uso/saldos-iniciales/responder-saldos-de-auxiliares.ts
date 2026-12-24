import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  LineaDeSaldoDeAuxiliar,
  PropositoDeSaldos,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type {
  ConsultasDeSaldosParaContabilidad,
  SaldoDeProveedorParaContabilidad,
} from '../../puertos/puertos-de-saldos-para-contabilidad.js';

export interface DependenciasDeLosSaldosDeAuxiliares {
  consultas: ConsultasDeSaldosParaContabilidad;
  cargaInicial: CargaInicial;
}

const lineaDeProveedor = (saldo: SaldoDeProveedorParaContabilidad): LineaDeSaldoDeAuxiliar => ({
  rol: 'proveedores',
  llave: saldo.categoriaId,
  terceroId: saldo.terceroId,
  montoCentavos: -saldo.netoCentavos,
  etiqueta: saldo.nombre,
});

/** En la cuadratura, sin saldos, informa cero: así lo que quede en Proveedores también se ve (CT-ORI-h). */
const PROVEEDORES_EN_CERO: LineaDeSaldoDeAuxiliar = {
  rol: 'proveedores',
  llave: null,
  terceroId: null,
  montoCentavos: 0,
  etiqueta: 'Proveedores',
};

function lineasDeProveedores(
  saldos: readonly SaldoDeProveedorParaContabilidad[],
  proposito: PropositoDeSaldos,
): LineaDeSaldoDeAuxiliar[] {
  const conSaldo = saldos.filter(({ netoCentavos }) => netoCentavos !== 0).map(lineaDeProveedor);
  return conSaldo.length === 0 && proposito === 'cuadratura' ? [PROVEEDORES_EN_CERO] : conSaldo;
}

/** Lo retenido antes del inicio y aún no enterado va en una sola línea, sin auxiliar ni llave (acreedor). */
function lineaDeRetenciones(saldos: readonly SaldoDeProveedorParaContabilidad[]): LineaDeSaldoDeAuxiliar[] {
  const total = saldos.reduce((suma, { retencionesPorPracticarCentavos }) => suma + retencionesPorPracticarCentavos, 0);
  if (total === 0) return [];
  return [
    {
      rol: 'retenciones_de_apertura',
      llave: null,
      terceroId: null,
      montoCentavos: -total,
      etiqueta: 'Retenciones por practicar de los saldos iniciales',
    },
  ];
}

/** Lo retenido de saldos iniciales ya pagados no se asienta (no se sabe si se enteró): se avisa para que lo revise el contador. */
function pendienteDeRetencionesPagadas(saldos: readonly SaldoDeProveedorParaContabilidad[]): string[] {
  const total = saldos.reduce(
    (suma, { retencionesDeSaldosPagadosCentavos }) => suma + retencionesDeSaldosPagadosCentavos,
    0,
  );
  if (total === 0) return [];
  return [
    `Hay Q${deCentavos(total)} de retenciones de saldos iniciales que ya se pagaron antes del inicio y no se incluyeron en la apertura: ` +
      'si no se enteraron a la SAT, el contador las asienta a mano en Retenciones de apertura.',
  ];
}

/**
 * Responde la pregunta `contabilidad.saldos_de_auxiliares` con lo que la empresa debe a sus proveedores al corte
 * (rol `proveedores`, neto de retenciones, por tercero y categoría; acreedor = negativo). Solo para la apertura suma
 * las retenciones por practicar de los saldos iniciales (`retenciones_de_apertura`): nunca en una cuadratura, porque
 * nadie las marca como enteradas y la diferencia no se cerraría jamás. Los pagos por aplicar y el efectivo para pagos
 * de antes del inicio todavía no se informan.
 */
export class ResponderSaldosDeAuxiliaresDeCuentasPorPagar {
  constructor(private readonly dependencias: DependenciasDeLosSaldosDeAuxiliares) {}

  async ejecutar(
    operador: Operador,
    { fecha, proposito }: { fecha: string; proposito: PropositoDeSaldos },
  ): Promise<SaldosDeAuxiliares> {
    const { consultas, cargaInicial } = this.dependencias;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const saldos = await consultas.porProveedor({ empresaId: operador.empresaId, corte: fecha, fechaDeInicio });
    return {
      nombreDelModulo: 'Cuentas por pagar',
      lineas: [
        ...lineasDeProveedores(saldos, proposito),
        ...(proposito === 'apertura' ? lineaDeRetenciones(saldos) : []),
      ],
      pendientes: proposito === 'apertura' ? pendienteDeRetencionesPagadas(saldos) : [],
    };
  }
}
