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

/** El recurso con alcance por registro: sin alcance total, el usuario no ve todos los fondos. */
const RECURSO_DE_FONDOS = 'caja-chica.fondos';

const AVISO_DE_ALCANCE =
  'Quien pregunta no tiene alcance total sobre los fondos de Caja chica: no se informan los saldos por fondo ' +
  '(se cuadrarían contra una parte de la cuenta).';

function avisoDeAtrasados({ atrasados }: DocumentosSinAsignarAlCorte): string[] {
  if (atrasados.cantidad === 0) return [];
  return [
    `Caja chica tiene ${atrasados.cantidad} documento(s) con más de 30 días sin asignar a un fondo` +
      `${atrasados.desde ? ` (el más antiguo, del ${atrasados.desde})` : ''}.`,
  ];
}

/**
 * Responde a Contabilidad lo que Caja chica sabe de su lado (pregunta `contabilidad.saldos_de_auxiliares` y
 * `contabilidad.llaves_de_enlace`): el efectivo de cada fondo (`caja_chica`) y el total de documentos del libro que tiene sin
 * asignar (`documentos_por_asignar`, V-2); en `pendientes`, cuántos llevan más de 30 días. Corre en la transacción de quien
 * pregunta.
 */
export class ResponderAContabilidadDeCajaChica {
  constructor(private readonly consultas: ConsultasParaContabilidad) {}

  async saldos(operador: Operador, { fecha }: { fecha: string }): Promise<SaldosDeAuxiliares> {
    const sinAsignar = await this.consultas.documentosSinAsignar(fecha);
    const alcanceTotal = operador.recursosAlcanceTotal?.includes(RECURSO_DE_FONDOS) ?? false;
    const lineas: LineaDeSaldoDeAuxiliar[] = [
      {
        rol: 'documentos_por_asignar',
        llave: null,
        terceroId: null,
        montoCentavos: sinAsignar.saldoCentavos,
        etiqueta: `Documentos sin asignar de Caja chica (${sinAsignar.cantidad})`,
      },
    ];
    if (alcanceTotal) lineas.push(...(await this.lineasDeLosFondos(fecha)));
    return {
      nombreDelModulo: 'Caja chica',
      lineas,
      pendientes: [...(alcanceTotal ? [] : [AVISO_DE_ALCANCE]), ...avisoDeAtrasados(sinAsignar)],
    };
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
