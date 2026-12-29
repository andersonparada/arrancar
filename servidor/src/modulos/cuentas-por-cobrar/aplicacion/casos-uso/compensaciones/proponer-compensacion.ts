import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { CargoPorCompensar } from '../../../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import { claseDeReciboDe } from '../../../dominio/cobros/clases-de-recibo.js';
import { CompensacionEntreDistintos } from '../../../dominio/compensaciones/errores.js';
import { repartir } from '../../../dominio/compensaciones/reglas.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import type { DependenciasDeCompensaciones } from '../../apoyo/compensaciones/dependencias-de-compensaciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { FilaDeDocumento } from '../../puertos/puertos-de-consultas.js';

/** Más de lo que cabe en una compensación: lo que sobre queda para otra. */
const TOPE_DE_CARGOS = 200;

interface Cobrable {
  fila: FilaDeDocumento;
  clase: 'cobro' | 'pago_de_control';
  retencion: number;
  disponible: number;
}

/**
 * Qué se puede compensar con una persona que es cliente y proveedor: lo que debe y lo que se le debe, con lo que se
 * propone de cada documento (el menor de los dos totales, del más viejo al más nuevo). Solo lee.
 */
export class ProponerCompensacion extends CasoDeUsoConFuncion<{ clienteId: string }, PropuestaDeCompensacionDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeCompensaciones) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, CompensacionEntreDistintos si el cliente no es además proveedor. */
  protected async correr(
    operador: Operador,
    { clienteId }: { clienteId: string },
  ): Promise<PropuestaDeCompensacionDto> {
    const { partes, pagos } = this.dependencias;
    const cliente = await partes.delCliente(clienteId);
    if (!cliente) throw new RecursoNoEncontrado('El cliente');
    const proveedorId = await partes.proveedorDelTercero(cliente.terceroId);
    if (!proveedorId) throw new CompensacionEntreDistintos();
    const cobrables = await this.cobrables(operador, clienteId);
    const pagables = await pagos.cargos(operador, proveedorId);
    return propuesta({ clienteId, proveedorId, nombre: cliente.nombre }, cobrables, pagables);
  }

  private async cobrables(operador: Operador, clienteId: string): Promise<Cobrable[]> {
    const { consultas, retenciones, reloj } = this.dependencias;
    const filtro = { clienteId, clase: 'cargo' as const, estado: 'vigente' as const, conSaldo: true };
    const paginacion = { pagina: 1, limite: TOPE_DE_CARGOS };
    const { filas } = await consultas.listar(filtro, paginacion, await reloj.hoy(operador));
    const ids = filas.flatMap(({ documento }) => documento.documentoId ?? []);
    const pendientes = await retenciones.sinDescontar(operador, clienteId, ids);
    const porAntiguedad = [...filas].sort((a, b) => a.documento.fechaEmision.localeCompare(b.documento.fechaEmision));
    return porAntiguedad.map((fila) => {
      const retencion = pendientes.get(fila.documento.documentoId ?? '') ?? 0;
      const disponible = Math.max(fila.saldoCentavos - retencion, 0);
      return { fila, clase: claseDeReciboDe(fila.documento), retencion, disponible };
    });
  }
}

/** Lo fiscal y lo de control no se mezclan: se propone lo fiscal y, si no hay, lo de control. */
const claseQueSePropone = (cobrables: readonly Cobrable[]) =>
  cobrables.some(({ clase, disponible }) => clase === 'cobro' && disponible > 0) ? 'cobro' : 'pago_de_control';

const suma = (montos: readonly number[]) => montos.reduce((total, monto) => total + monto, 0);

function propuesta(
  partes: { clienteId: string; proveedorId: string; nombre: string },
  cobrables: readonly Cobrable[],
  pagables: readonly CargoPorCompensar[],
) {
  const clase = claseQueSePropone(cobrables);
  const porCobrar = cobrables.map((cobrable) => (cobrable.clase === clase ? cobrable.disponible : 0));
  const porPagar = pagables.map(({ autorizado, saldoCentavos }) => (autorizado ? saldoCentavos : 0));
  const total = Math.min(suma(porCobrar), suma(porPagar));
  const delCobro = repartir(total, porCobrar);
  const delPago = repartir(total, porPagar);
  return {
    ...partes,
    total: deCentavos(total),
    porCobrar: cobrables.map((cobrable, indice) => renglonPorCobrar(cobrable, delCobro[indice]!)),
    porPagar: pagables.map((cargo, indice) => renglonPorPagar(cargo, delPago[indice]!)),
  };
}

const renglonPorCobrar = ({ fila, clase, retencion, disponible }: Cobrable, propuesto: number) => ({
  cargoId: fila.documento.id,
  etiqueta: etiquetaDe(fila.documento),
  clase,
  fechaEmision: fila.documento.fechaEmision,
  vencimiento: fila.documento.vencimiento,
  saldo: deCentavos(fila.saldoCentavos),
  retencionSinDescontar: deCentavos(retencion),
  disponible: deCentavos(disponible),
  propuesto: deCentavos(propuesto),
});

const renglonPorPagar = ({ saldoCentavos, ...cargo }: CargoPorCompensar, propuesto: number) => ({
  ...cargo,
  saldo: deCentavos(saldoCentavos),
  propuesto: deCentavos(propuesto),
});

export type PropuestaDeCompensacionDto = ReturnType<typeof propuesta>;
