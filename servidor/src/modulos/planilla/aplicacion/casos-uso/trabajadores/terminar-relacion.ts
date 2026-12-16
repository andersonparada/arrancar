import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigeConstanciaEscrita, type TerminacionDeRelacion } from '../../../dominio/datos-de-relacion.js';
import {
  CausaNoCorrespondeAlContrato,
  ConfirmacionDeInamovilidadRequerida,
  ConstanciaEscritaRequerida,
} from '../../../dominio/errores-de-finiquito.js';
import { RelacionEnOtroEstado } from '../../../dominio/errores-de-trabajador.js';
import { finDePlazoAntesDeLaFechaPactada, terminoPasadoElPlazoPactado } from '../../../dominio/plazo-del-contrato.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  fichaDe,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

/** El aviso de una terminación de persona con `es_madre`: puede tener inamovilidad y la reinstalación es un riesgo (P-44). */
export const AVISO_DE_POSIBLE_INAMOVILIDAD = 'terminacion_con_posible_inamovilidad';

/** El aviso de una relación a plazo por fecha que terminó pasada la fecha pactada: se tiene por indefinida (CT art. 26). */
export const AVISO_DE_POSIBLE_CONTRATO_INDEFINIDO = 'posible_contrato_indefinido';

/** La ficha de la persona terminada, con los avisos de la terminación (códigos, sin cifras). */
export type FichaTerminada = FichaDeTrabajador & { avisosDeLaTerminacion: string[] };

interface Terminacion {
  trabajadorId: string;
  terminacion: TerminacionDeRelacion;
  vista: VistaDelTrabajador;
  /** Debe ser `true`: la persona no está embarazada, en lactancia ni con inamovilidad (CT art. 151 c, P-44). */
  confirmoSinInamovilidad?: boolean;
  /** Obligatoria con renuncia o mutuo acuerdo: consta por escrito y firmado por el trabajador (CT arts. 30 y 83). */
  constaPorEscrito?: boolean;
}

/** La renuncia y el mutuo acuerdo exigen la confirmación del escrito firmado. @throws ConstanciaEscritaRequerida */
export function exigirConstanciaEscrita(terminacion: TerminacionDeRelacion, constaPorEscrito: boolean): void {
  if (exigeConstanciaEscrita(terminacion.causaDeFin) && !constaPorEscrito) throw new ConstanciaEscritaRequerida();
}

/** Un contrato indefinido no termina por fin de plazo u obra, ni uno por fecha antes de la fecha pactada. */
export function causaNoCorrespondeAlContrato(relacion: RelacionLaboral, terminacion: TerminacionDeRelacion): boolean {
  const datos = relacion.instantanea();
  const indefinidoConFinDePlazo =
    terminacion.causaDeFin === 'fin_de_plazo_u_obra' && datos.tipoDeContrato === 'indefinido';
  return indefinidoConFinDePlazo || finDePlazoAntesDeLaFechaPactada(datos, terminacion);
}

export class TerminarRelacion {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Termina la relación vigente: cierra su condición vigente en la fecha de fin y deja a la persona fuera de las
   * planillas siguientes. Queda en la auditoría permanente con la relación como estaba.
   * @throws ConfirmacionDeInamovilidadRequerida si no se confirmó que la persona no tiene inamovilidad.
   * @throws ConstanciaEscritaRequerida con renuncia o mutuo acuerdo sin confirmar el escrito firmado; la confirmación
   *   queda en el detalle de la auditoría.
   * @throws CausaNoCorrespondeAlContrato si el contrato es indefinido y la causa es fin de plazo u obra, o si es a plazo
   *   por fecha y la fecha de fin es anterior a la pactada (§26.6).
   * @throws RelacionEnOtroEstado si no hay relación vigente o la condición vigente empieza después de la fecha de fin.
   * @throws TrabajadorInvalido si la fecha o la causa no valen.
   */
  ejecutar(operador: Operador, datos: Terminacion): Promise<FichaTerminada> {
    const { trabajadorId, terminacion, vista } = datos;
    if (datos.confirmoSinInamovilidad !== true) throw new ConfirmacionDeInamovilidadRequerida();
    exigirConstanciaEscrita(terminacion, datos.constaPorEscrito === true);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const avisosDeLaTerminacion = await this.terminar(trabajadorId, terminacion, datos.constaPorEscrito === true);
      return { ...(await fichaDe(this.dependencias, operador, { trabajadorId, vista })), avisosDeLaTerminacion };
    });
  }

  /**
   * Lo mismo que `ejecutar`, dentro de la transacción de quien llama (la terminación de un lote usa una sola) y sin armar
   * la ficha. La auditoría lleva en su detalle la confirmación de inamovilidad (P-44) y, si la hubo, la del escrito firmado. Devuelve los avisos
   * de la terminación (`terminacion_con_posible_inamovilidad` si la persona es madre).
   * @throws CausaNoCorrespondeAlContrato, RelacionEnOtroEstado, TrabajadorInvalido
   */
  async terminar(
    trabajadorId: string,
    terminacion: TerminacionDeRelacion,
    constaPorEscrito = false,
  ): Promise<string[]> {
    const { trabajadores, relaciones, consultas } = this.dependencias;
    const trabajador = await trabajadorExistente(trabajadores, trabajadorId);
    const relacion = await relaciones.vigenteDe(trabajadorId);
    if (!relacion) throw new RelacionEnOtroEstado('La persona no tiene una relación laboral vigente.');
    if (causaNoCorrespondeAlContrato(relacion, terminacion)) throw new CausaNoCorrespondeAlContrato([trabajadorId]);
    const anterior = (await consultas.relacionesDe(trabajadorId)).find(({ id }) => id === relacion.id.valor);
    relacion.terminar(terminacion);
    await this.cerrarCondicionVigente(relacion.id.valor, terminacion.fechaDeFin);
    await relaciones.guardar(relacion);
    trabajador.marcarActivo(false);
    await trabajadores.guardar(trabajador);
    const confirmaciones = { confirmoSinInamovilidad: true, ...(constaPorEscrito ? { constaPorEscrito } : {}) };
    await this.auditar(trabajadorId, { ...anterior, ...confirmaciones });
    const avisos = trabajador.instantanea().esMadre ? [AVISO_DE_POSIBLE_INAMOVILIDAD] : [];
    return terminoPasadoElPlazoPactado(relacion.instantanea(), terminacion.fechaDeFin)
      ? [...avisos, AVISO_DE_POSIBLE_CONTRATO_INDEFINIDO]
      : avisos;
  }

  private auditar(trabajadorId: string, anterior: unknown): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_TRABAJADORES,
      registroId: trabajadorId,
      accion: 'cerrar',
      anterior,
    });
  }

  /** La condición vigente rige hasta la fecha de fin de la relación. */
  private async cerrarCondicionVigente(relacionId: string, fechaDeFin: string): Promise<void> {
    const vigente = await this.dependencias.condiciones.vigenteDe(relacionId);
    if (!vigente) return;
    if (vigente.instantanea().vigenteDesde > fechaDeFin) {
      throw new RelacionEnOtroEstado('La condición vigente empieza después de la fecha de fin.');
    }
    vigente.fijarVigenteHasta(fechaDeFin);
    await this.dependencias.condiciones.guardar(vigente);
  }
}
