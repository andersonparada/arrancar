import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { anioConNumero, numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';
import {
  ConstanciaSoloDeVacaciones,
  PlanillaNoImprimible,
  PlanillaSinGoces,
} from '../../../dominio/errores-de-impresion.js';
import type { ConstanciaDeVacaciones, ReciboDelGoce } from '../../dto/constancia-de-vacaciones.dto.js';
import type { ArchivoGenerado } from '../../dto/impresion.dto.js';
import { esProyectoDeImpreso } from '../../impresion/marcas-del-impreso.js';
import { VERSION_DE_LA_CONSTANCIA_DE_VACACIONES } from '../../impresion/texto-de-la-constancia-de-vacaciones.js';
import type { ConstanciaLeida, LectorDeConstanciaDeVacaciones } from '../../lector-de-constancia-de-vacaciones.js';
import type {
  ConsultasDeConstanciasDeVacaciones,
  GeneradorDePdfDeConstanciaDeVacaciones,
} from '../../puertos/puertos-de-constancia-de-vacaciones.js';
import type { EmisionDeConstancia } from '../../puertos/puertos-de-impresion.js';
import type { DependenciasDeImpresion } from './dependencias-de-impresion.js';

export interface DependenciasDeConstanciasDeVacaciones extends Pick<
  DependenciasDeImpresion,
  'consultas' | 'politicas' | 'empresa' | 'emisiones'
> {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  constancias: ConsultasDeConstanciasDeVacaciones;
  lector: Pick<LectorDeConstanciaDeVacaciones, 'leer'>;
  generadorDeVacaciones: GeneradorDePdfDeConstanciaDeVacaciones;
}

interface Pedida {
  novedadId: string;
  recibo: ReciboDelGoce | null;
}

/**
 * La constancia de vacaciones que la persona firma o marca con su huella (CT art. 137). No lleva dinero, así que no exige
 * ver montos. Se dibuja al pedirla; con la planilla que las paga aprobada, la primera impresión es el original y las
 * siguientes salen como reimpresión. Cada impresión queda en la auditoría (`planilla.constancias`).
 */
export class GenerarConstanciasDeVacaciones {
  constructor(private readonly dependencias: DependenciasDeConstanciasDeVacaciones) {}

  /** @throws RecursoNoEncontrado, ConstanciaSoloDeVacaciones, PlanillaNoImprimible o PlanillaSinGoces. */
  async dePlanilla(operador: Operador, planillaId: string): Promise<ArchivoGenerado> {
    const { unidadDeTrabajo, consultas, constancias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await consultas.obtener(planillaId);
      if (planilla.tipo !== 'vacaciones') throw new ConstanciaSoloDeVacaciones();
      if (planilla.estado === 'anulada') throw new PlanillaNoImprimible(planilla.estado);
      const recibos = await constancias.recibosDeLaPlanilla(planillaId);
      if (recibos.length === 0) throw new PlanillaSinGoces();
      const pedidas = recibos.map((recibo) => ({ novedadId: recibo.novedadId, recibo }));
      const nombre = `constancias-de-vacaciones-${anioConNumero(planilla.anio, planilla.numero)}.pdf`;
      return { nombre, contenido: await this.imprimir(operador, pedidas) };
    });
  }

  /** La de un goce, se pague como se pague. @throws RecursoNoEncontrado */
  async deGoce(operador: Operador, novedadId: string): Promise<ArchivoGenerado> {
    const { unidadDeTrabajo, constancias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pedida = { novedadId, recibo: await constancias.reciboDe(novedadId) };
      return { nombre: 'constancia-de-vacaciones.pdf', contenido: await this.imprimir(operador, [pedida]) };
    });
  }

  /** El PDF se genera dentro de la transacción: si falla, la impresión no cuenta ni deja rastro. */
  private async imprimir(operador: Operador, pedidas: Pedida[]): Promise<Buffer> {
    const { politicas, empresa, generadorDeVacaciones } = this.dependencias;
    const lista: ConstanciaDeVacaciones[] = [];
    for (const pedida of pedidas) lista.push(await this.una(operador, pedida));
    const { copias } = await politicas.paraImprimir(operador);
    return generadorDeVacaciones.generar({ empresa: await empresa.datos(operador), copias, constancias: lista });
  }

  private async una(operador: Operador, { novedadId, recibo }: Pedida): Promise<ConstanciaDeVacaciones> {
    const goce = await this.dependencias.constancias.goce(novedadId);
    if (!goce) throw new RecursoNoEncontrado('El goce de vacaciones');
    const leida = await this.dependencias.lector.leer(operador, goce, recibo);
    return { ...leida, ...(await this.emitir(novedadId, recibo, leida)) };
  }

  /** Cuenta la impresión: con la planilla aprobada o pagada, original o copia; antes, solo queda en la auditoría. */
  private async emitir(novedadId: string, recibo: ReciboDelGoce | null, { primerDia }: ConstanciaLeida) {
    const emision = await this.registrarEmision(recibo);
    await this.auditar(novedadId, recibo, { goce: primerDia, impresion: emision?.impresiones ?? null });
    if (emision === null) return { version: VERSION_DE_LA_CONSTANCIA_DE_VACACIONES, reimpresionDe: null };
    return {
      version: emision.versionDelTexto,
      reimpresionDe: emision.impresiones > 1 ? emision.primeraEmision : null,
    };
  }

  private auditar(novedadId: string, recibo: ReciboDelGoce | null, datos: { goce: string; impresion: number | null }) {
    const planilla = recibo && numeroConAnio(recibo.planilla.numero, recibo.planilla.anio);
    return this.dependencias.auditoria.registrar({
      recurso: 'planilla.constancias',
      registroId: recibo?.reciboId ?? novedadId,
      accion: 'imprimir',
      anterior: { ...datos, planilla },
    });
  }

  private registrarEmision(recibo: ReciboDelGoce | null): Promise<EmisionDeConstancia | null> {
    if (recibo === null || esProyectoDeImpreso(recibo.planilla.estado)) return Promise.resolve(null);
    return this.dependencias.emisiones.registrarImpresion(recibo.reciboId, VERSION_DE_LA_CONSTANCIA_DE_VACACIONES, []);
  }
}
