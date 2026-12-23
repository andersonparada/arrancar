import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  LlaveDeEnlace,
  LineaDeSaldoDeAuxiliar,
  RolDeCuenta,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import type {
  ConsultasParaContabilidad,
  DocumentosSinAsignarAlCorte,
} from '../../puertos/consultas-para-contabilidad.js';
import type { CargaInicial } from '../../puertos/carga-inicial.js';

/** El recurso con alcance por registro: sin alcance total, el usuario no ve todos los fondos. */
const RECURSO_DE_FONDOS = 'caja-chica.fondos';

const AVISO_DE_ALCANCE =
  'Quien pregunta no tiene alcance total sobre los fondos de Caja chica: no se informan los saldos por fondo ' +
  '(se cuadrarían contra una parte de la cuenta).';

const APERTURA_SIN_ALCANCE =
  'La apertura de la contabilidad lleva todos los fondos de Caja chica: para armarla, o para cerrar la carga inicial que ' +
  'la arma, pida a un usuario que vea todos los fondos.';

const AVISO_DE_ASIGNADOS_SIN_ALCANCE = ' Tampoco los documentos asignados a un fondo antes del inicio de la empresa.';

function avisoDeAtrasados({ atrasados }: DocumentosSinAsignarAlCorte): string[] {
  if (atrasados.cantidad === 0) return [];
  return [
    `Caja chica tiene ${atrasados.cantidad} documento(s) con más de 30 días sin asignar a un fondo` +
      `${atrasados.desde ? ` (el más antiguo, del ${atrasados.desde})` : ''}.`,
  ];
}

/** Si el corte es anterior al inicio de la empresa y si quien pregunta ve todos los fondos. */
interface Vista {
  antesDelInicio: boolean;
  alcanceTotal: boolean;
}

/** La línea de `documentos_por_asignar` y lo que hay que avisar de ella. */
interface PorAsignar {
  linea: LineaDeSaldoDeAuxiliar;
  atrasados: string[];
}

const lineaPorAsignar = (montoCentavos: number, etiqueta: string): LineaDeSaldoDeAuxiliar => ({
  rol: 'documentos_por_asignar',
  llave: null,
  terceroId: null,
  montoCentavos,
  etiqueta,
});

/**
 * Responde a Contabilidad lo que Caja chica sabe de su lado (pregunta `contabilidad.saldos_de_auxiliares` y
 * `contabilidad.llaves_de_enlace`): el efectivo de cada fondo (`caja_chica`) y el total de documentos del libro que tiene sin
 * asignar (`documentos_por_asignar`, V-2); en `pendientes`, cuántos llevan más de 30 días. Con un corte anterior al inicio
 * de la empresa, esa línea lleva en cambio lo ya asignado (la deuda la pone la partida de cada compra), y solo si quien
 * pregunta ve todos los fondos. Corre en la transacción de quien pregunta.
 */
export class ResponderAContabilidadDeCajaChica {
  constructor(
    private readonly consultas: ConsultasParaContabilidad,
    private readonly cargaInicial: CargaInicial,
  ) {}

  async saldos(operador: Operador, { fecha }: { fecha: string }): Promise<SaldosDeAuxiliares> {
    const vista = await this.vistaDe(operador, fecha);
    const { antesDelInicio, alcanceTotal } = vista;
    const porAsignar = await this.porAsignar(fecha, vista);
    const lineas = porAsignar ? [porAsignar.linea] : [];
    if (alcanceTotal) lineas.push(...(await this.lineasDeLosFondos(fecha)));
    const aviso = antesDelInicio ? AVISO_DE_ALCANCE + AVISO_DE_ASIGNADOS_SIN_ALCANCE : AVISO_DE_ALCANCE;
    return {
      nombreDelModulo: 'Caja chica',
      lineas,
      pendientes: [...(alcanceTotal ? [] : [aviso]), ...(porAsignar?.atrasados ?? [])],
      ...(alcanceTotal ? {} : { alcanceIncompleto: APERTURA_SIN_ALCANCE }),
    };
  }

  private async vistaDe(operador: Operador, fecha: string): Promise<Vista> {
    const { fechaDeInicio } = await this.cargaInicial.obtener(operador);
    return {
      antesDelInicio: fechaDeInicio !== null && fecha < fechaDeInicio,
      alcanceTotal: operador.recursosAlcanceTotal?.includes(RECURSO_DE_FONDOS) ?? false,
    };
  }

  /** `null` si lo que se informaría es solo una parte: lo asignado, visto sin todos los fondos. */
  private async porAsignar(fecha: string, { antesDelInicio, alcanceTotal }: Vista): Promise<PorAsignar | null> {
    if (antesDelInicio) {
      if (!alcanceTotal) return null;
      const { saldoCentavos, cantidad } = await this.consultas.documentosYaAsignados(fecha);
      const etiqueta = `Documentos asignados antes del inicio de la empresa (${cantidad})`;
      return { linea: lineaPorAsignar(saldoCentavos, etiqueta), atrasados: [] };
    }
    const sinAsignar = await this.consultas.documentosSinAsignar(fecha);
    const etiqueta = `Documentos sin asignar de Caja chica (${sinAsignar.cantidad})`;
    return { linea: lineaPorAsignar(sinAsignar.saldoCentavos, etiqueta), atrasados: avisoDeAtrasados(sinAsignar) };
  }

  private async lineasDeLosFondos(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const fondos = await this.consultas.saldosDeLosFondos(fecha);
    return fondos.map(({ fondoId, nombre, saldoCentavos }) => ({
      rol: 'caja_chica',
      llave: fondoId,
      terceroId: null,
      montoCentavos: saldoCentavos,
      etiqueta: `Fondo ${nombre} (Q ${deCentavos(saldoCentavos)})`,
    }));
  }

  /** Los fondos son la llave del rol `caja_chica`; de los demás roles no dice nada. */
  async llaves({ rol }: { rol: RolDeCuenta }): Promise<LlaveDeEnlace[] | null> {
    if (rol !== 'caja_chica') return null;
    const fondos = await this.consultas.fondosParaEnlazar();
    return fondos.map(({ id, nombre, activo }) => ({ llave: id, nombre, activo }));
  }
}
