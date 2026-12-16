import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  LineaDeSaldoDeAuxiliar,
  LlaveDeEnlace,
  PropositoDeSaldos,
  RolDeCuenta,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import type { TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
import type {
  ConsultasParaContabilidad,
  PoliticaContable,
  PoliticasContables,
  RepositorioDeProvisiones,
  SaldoDeProvision,
} from '../../puertos/puertos-de-provisiones.js';

const NOMBRE_DE_LA_PROVISION: Record<TipoDeProvision, string> = {
  aguinaldo: 'aguinaldo',
  bono_14: 'Bono 14',
  vacaciones: 'vacaciones',
  indemnizacion: 'indemnización',
};

const AVISO_SIN_AUXILIAR =
  'Los sueldos por pagar, las cuotas del IGSS y el ISR por enterar al corte no tienen auxiliar en Planilla: van en la partida de apertura que arma el contador.';

const AVISO_DE_ESPECIE_CON_IVA =
  'La especie entregada al personal puede causar IVA (Ley del IVA, art. 3, num. 6): el contador debe emitir la factura o la autofactura.';

const CUOTAS: LlaveDeEnlace[] = [
  { llave: 'laboral', nombre: 'Cuota laboral del IGSS', activo: true },
  { llave: 'patronal', nombre: 'Cuota patronal del IGSS', activo: true },
  { llave: 'irtra', nombre: 'IRTRA', activo: true },
  { llave: 'intecap', nombre: 'INTECAP', activo: true },
];

const LLAVE_NO_DEDUCIBLE: LlaveDeEnlace = {
  llave: 'no_deducible',
  nombre: 'Sueldos sin planilla del IGSS (no deducibles)',
  activo: true,
};

/** Las provisiones por trabajador o por tipo, con signo contable (el acreedor es negativo). */
function lineasDeProvision(saldos: readonly SaldoDeProvision[], politica: PoliticaContable): LineaDeSaldoDeAuxiliar[] {
  const lineas = new Map<string, LineaDeSaldoDeAuxiliar>();
  for (const saldo of saldos) {
    const terceroId = politica.detalleDeProvisiones === 'por_trabajador' ? saldo.terceroId : null;
    const clave = `${saldo.tipo}|${terceroId ?? ''}`;
    const actual = lineas.get(clave);
    lineas.set(clave, {
      rol: `provision_${saldo.tipo}`,
      llave: null,
      terceroId,
      montoCentavos: (actual?.montoCentavos ?? 0) - saldo.saldoCentavos,
      etiqueta: `Provisión de ${NOMBRE_DE_LA_PROVISION[saldo.tipo]}${terceroId === null ? '' : ' por trabajador'}`,
    });
  }
  return [...lineas.values()].filter(({ montoCentavos }) => montoCentavos !== 0);
}

/**
 * Responde a Contabilidad lo que Planilla sabe de su lado (`contabilidad.saldos_de_auxiliares` y
 * `contabilidad.llaves_de_enlace`): el saldo de las cuatro provisiones por trabajador (o por tipo con
 * `detalle_de_provisiones = por_rol`), que sale del registro de movimientos de provisión. En la apertura solo se pasa lo
 * acreedor, aunque la política de indemnización sea `ninguna` (§29). Corre en la transacción de quien pregunta.
 */
export class ResponderAContabilidadDePlanilla {
  constructor(
    private readonly dependencias: {
      provisiones: RepositorioDeProvisiones;
      politicas: PoliticasContables;
      consultas: ConsultasParaContabilidad;
    },
  ) {}

  async saldos(
    operador: Operador,
    datos: { fecha: string; proposito: PropositoDeSaldos },
  ): Promise<SaldosDeAuxiliares> {
    const { provisiones, politicas } = this.dependencias;
    const politica = await politicas.leer(operador);
    const saldos = await provisiones.saldosDeLaEmpresa(datos.fecha);
    const considerados =
      datos.proposito === 'apertura' ? saldos.filter(({ saldoCentavos }) => saldoCentavos > 0) : saldos;
    const lineas = lineasDeProvision(considerados, politica).map((linea) => ({
      ...linea,
      etiqueta: `${linea.etiqueta} (Q ${deCentavos(Math.abs(linea.montoCentavos))})`,
    }));
    const pendientes = [AVISO_SIN_AUXILIAR, ...(politica.especieConIva === 'si' ? [AVISO_DE_ESPECIE_CON_IVA] : [])];
    return { nombreDelModulo: 'Planilla', lineas, pendientes };
  }

  /** Los conceptos son la llave del gasto y de los ajustes del neto; las cuotas y las localidades, de sus roles. */
  async llaves({ rol }: { rol: RolDeCuenta }): Promise<LlaveDeEnlace[] | null> {
    const { consultas } = this.dependencias;
    if (rol === 'cuotas_de_seguridad_social_por_pagar') return CUOTAS;
    if (rol === 'mano_de_obra_por_asignar') return (await consultas.localidadesParaEnlazar()).map(aLlave);
    if (rol === 'ajustes_de_neto_de_planilla')
      return (await consultas.conceptosParaEnlazar(['ajuste_de_neto'])).map(aLlave);
    const delGasto: RolDeCuenta[] = ['planilla_administracion', 'planilla_ventas', 'mano_de_obra_de_produccion'];
    if (!delGasto.includes(rol)) return null;
    return [LLAVE_NO_DEDUCIBLE, ...(await consultas.conceptosParaEnlazar()).map(aLlave)];
  }
}

const aLlave = ({ id, nombre, activo }: { id: string; nombre: string; activo: boolean }): LlaveDeEnlace => ({
  llave: id,
  nombre,
  activo,
});
