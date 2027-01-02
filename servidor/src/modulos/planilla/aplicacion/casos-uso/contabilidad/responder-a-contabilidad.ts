import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  LineaDeSaldoDeAuxiliar,
  LlaveDeEnlace,
  PropositoDeSaldos,
  RolDeCuenta,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import type { TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
import type { HayTrabajadores } from '../../puertos/puerto-de-hay-trabajadores.js';
import type {
  ConsultasParaContabilidad,
  PermisoDeVerFichas,
  PoliticaContable,
  PoliticasContables,
  RegimenDeIvaDeLaEmpresa,
  RepositorioDeProvisiones,
  SaldoDeProvision,
  VigenciasDeProvisiones,
} from '../../puertos/puertos-de-provisiones.js';
import {
  AVISO_DE_SALDOS_POR_REVERTIR,
  avisoDeCambioFueraDelEjercicio,
  haySaldosPorRevertir,
  avisoDeRetencionesSinBeneficiario,
  avisoDeVacacionesConSuSueldo,
  avisoDeVacacionesSinCargos,
  avisosDeIndemnizacionRetenida,
} from './avisos-de-la-cuadratura.js';
import { avisoDeEspecieConIva } from './aviso-de-especie-con-iva.js';

const NOMBRE_DE_LA_PROVISION: Record<TipoDeProvision, string> = {
  aguinaldo: 'aguinaldo',
  bono_14: 'Bono 14',
  vacaciones: 'vacaciones',
  indemnizacion: 'indemnización',
};

const ROLES_DE_PROVISION: RolDeCuenta[] = [
  'provision_aguinaldo',
  'provision_bono_14',
  'provision_vacaciones',
  'provision_indemnizacion',
];

const AVISO_SIN_AUXILIAR =
  'Los sueldos por pagar, las cuotas del IGSS y el ISR por enterar al corte no tienen auxiliar en Planilla: van en la partida de apertura que arma el contador. ' +
  'Las retenciones a terceros por entregar al corte van en la partida de apertura: las cuotas y los préstamos, por beneficiario; las retenciones judiciales, en un solo total y sin nombres. ' +
  'Van también en esa partida lo que deben los trabajadores (anticipos, préstamos y daños), el efectivo retirado para planilla que no se ha pagado ni liquidado y la provisión de cuotas omitidas. ' +
  'Ponga los saldos como estaban el día anterior al inicio, aunque después se haya anulado algo. ' +
  'Si arma otra vez la apertura, agregue a su partida lo de Planilla que se registró tarde y sigue vigente.';

const CUOTAS: LlaveDeEnlace[] = [
  { llave: 'laboral', nombre: 'Cuota laboral del IGSS', activo: true },
  { llave: 'patronal', nombre: 'Cuota patronal del IGSS', activo: true },
  { llave: 'irtra', nombre: 'IRTRA', activo: true },
  { llave: 'intecap', nombre: 'INTECAP', activo: true },
  { llave: 'ajuste_minimo', nombre: 'Ajuste a la cuota mínima del IGSS (patrono)', activo: true },
];

const LLAVE_NO_DEDUCIBLE: LlaveDeEnlace = {
  llave: 'no_deducible',
  nombre: 'Sueldos sin planilla del IGSS (no deducibles)',
  activo: true,
};

/**
 * Las provisiones por trabajador o por tipo, con signo contable (el acreedor es negativo). La etiqueta no lleva el monto:
 * el desglose de Planilla es de quien ve `planilla.montos.ver` (§29 b).
 */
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

interface Dependencias {
  provisiones: RepositorioDeProvisiones;
  politicas: PoliticasContables;
  consultas: ConsultasParaContabilidad;
  vigencias: VigenciasDeProvisiones;
  regimen: RegimenDeIvaDeLaEmpresa;
  fichas: PermisoDeVerFichas;
  trabajadores: HayTrabajadores;
}

/**
 * Responde a Contabilidad lo que Planilla sabe de su lado (`contabilidad.saldos_de_auxiliares` y
 * `contabilidad.llaves_de_enlace`): el saldo de las cuatro provisiones por trabajador (o por tipo con
 * `detalle_de_provisiones = por_rol`), que sale del registro de movimientos de provisión y solo cuenta lo que Contabilidad
 * registró; con el registro apagado a esa fecha no informa líneas y avisa a Contabilidad que revise el mayor
 * (`saldosPorRevertir`). En la apertura solo se pasa lo acreedor, aunque la política de indemnización sea `ninguna` (§29). El operador
 * del mediador no trae sus permisos, así que las etiquetas no llevan montos y la respuesta se marca `montosReservados`:
 * la revisión de la carga no desglosa a Planilla. Sin ningún trabajador no responde: así sus párrafos y montos no salen
 * (QA-21, punto 7). Corre en la transacción de quien pregunta.
 */
export class ResponderAContabilidadDePlanilla {
  constructor(private readonly dependencias: Dependencias) {}

  async saldos(
    operador: Operador,
    datos: { fecha: string; proposito: PropositoDeSaldos },
  ): Promise<SaldosDeAuxiliares | null> {
    const { provisiones, politicas, trabajadores } = this.dependencias;
    if (!(await trabajadores.enLaEmpresa())) return null;
    const politica = await politicas.leer(operador, datos.fecha);
    const saldos = await provisiones.saldosDeLaEmpresa(datos.fecha, { soloContables: true });
    const considerados =
      datos.proposito === 'apertura' ? saldos.filter(({ saldoCentavos }) => saldoCentavos > 0) : saldos;
    const porRevertir = haySaldosPorRevertir(saldos, politica.registrarProvisiones);
    return {
      nombreDelModulo: 'Planilla',
      lineas: politica.registrarProvisiones ? lineasDeProvision(considerados, politica) : [],
      pendientes: await this.pendientes(operador, { ...datos, politica, saldos }),
      montosReservados: true,
      ...(porRevertir
        ? { saldosPorRevertir: { roles: ROLES_DE_PROVISION, mensaje: AVISO_DE_SALDOS_POR_REVERTIR } }
        : {}),
    };
  }

  /** El aviso fijo y el del IVA de la especie siempre; los de la cuadratura solo cuando se pide la cuadratura. */
  private async pendientes(
    operador: Operador,
    datos: { fecha: string; proposito: PropositoDeSaldos; politica: PoliticaContable; saldos: SaldoDeProvision[] },
  ): Promise<string[]> {
    const { fecha, proposito, politica } = datos;
    const iva = await avisoDeEspecieConIva(this.dependencias.regimen, { operador, politica, fecha });
    const fijos = [AVISO_SIN_AUXILIAR, ...iva];
    return proposito === 'apertura' ? fijos : [...fijos, ...(await this.avisosDeCuadratura(operador, datos))];
  }

  private async avisosDeCuadratura(
    operador: Operador,
    datos: { fecha: string; saldos: SaldoDeProvision[] },
  ): Promise<string[]> {
    const { fecha, saldos } = datos;
    const { consultas, vigencias } = this.dependencias;
    return [
      ...avisoDeVacacionesSinCargos(saldos, fecha),
      ...avisoDeVacacionesConSuSueldo(await consultas.vacacionesConSuSueldo(fecha)),
      ...avisoDeRetencionesSinBeneficiario(await consultas.retencionesSinBeneficiario(fecha)),
      ...avisosDeIndemnizacionRetenida(saldos, { fecha, nombres: await this.nombresALaVista(operador, saldos) }),
      ...avisoDeCambioFueraDelEjercicio(await vigencias.listar(), fecha),
    ];
  }

  /** Vacío sin permiso de Planilla: Contabilidad solo sabe cuántas son (§29 b). */
  private async nombresALaVista(operador: Operador, saldos: readonly SaldoDeProvision[]) {
    if (!(await this.dependencias.fichas.puedeVer(operador))) return new Map<string, string>();
    const terceros = saldos.filter(({ tipo }) => tipo === 'indemnizacion').map(({ terceroId }) => terceroId);
    return this.dependencias.consultas.nombresDeTrabajadoresALaVista(terceros);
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
