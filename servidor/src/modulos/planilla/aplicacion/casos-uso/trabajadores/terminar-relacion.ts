import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { TerminacionDeRelacion } from '../../../dominio/datos-de-relacion.js';
import {
  CausaNoCorrespondeAlContrato,
  ConfirmacionDeInamovilidadRequerida,
} from '../../../dominio/errores-de-finiquito.js';
import { RelacionEnOtroEstado } from '../../../dominio/errores-de-trabajador.js';
import { finDePlazoAntesDeLaFechaPactada, terminoPasadoElPlazoPactado } from '../../../dominio/plazo-del-contrato.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import {
  AVISO_DE_PROTECCION_REGISTRADA,
  InamovilidadDeLaTerminacion,
  type PersonaATerminar,
  type ProteccionAlTerminar,
} from './inamovilidad-de-la-terminacion.js';
import { RastroDeIntentosDeTerminacion } from './rastro-de-intentos-de-terminacion.js';
import { RECURSO_DE_PROTECCION } from '../proteccion-de-maternidad/dependencias-de-proteccion.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  fichaDe,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';
import { ubicarNovedadesDeDescuentos } from './novedades-de-descuentos-de-la-persona.js';

/** El aviso de una terminación de persona con `es_madre`: puede tener inamovilidad y la reinstalación es un riesgo (P-44). */
export const AVISO_DE_POSIBLE_INAMOVILIDAD = 'terminacion_con_posible_inamovilidad';

/** El aviso de una relación a plazo por fecha que terminó pasada la fecha pactada: se tiene por indefinida (CT art. 26). */
export const AVISO_DE_POSIBLE_CONTRATO_INDEFINIDO = 'posible_contrato_indefinido';

/** El aviso de que queda una condonación o un reintegro por aplicar: no bloquea ni dice montos (§37.18, decisión 1). */
export const AVISO_DE_DESCUENTOS_PENDIENTES = 'descuentos_pendientes_al_terminar';

/**
 * Las versiones de los textos de las casillas que la persona aceptó (el texto vive en el cliente): van en el detalle de la
 * auditoría para saber qué se le mostró. Se sube la versión cada vez que el texto cambia.
 */
export const VERSION_DE_LA_CASILLA_DE_INAMOVILIDAD = 'inamovilidad-2026-12-16';
export const VERSION_DE_LA_CASILLA_DE_RENUNCIA = 'renuncia-2026-12-16';

/** La ficha de la persona terminada, con los avisos de la terminación (códigos, sin cifras). */
export type FichaTerminada = FichaDeTrabajador & { avisosDeLaTerminacion: string[] };

interface Terminacion {
  trabajadorId: string;
  terminacion: TerminacionDeRelacion;
  vista: VistaDelTrabajador;
  /** Debe ser `true`: la persona no está embarazada, en lactancia ni con inamovilidad (CT art. 151 c, P-44). */
  confirmoSinInamovilidad?: boolean;
  /** La renuncia o el acuerdo constan por escrito y son voluntarios: se pide en toda renuncia y todo mutuo acuerdo. */
  confirmoRenunciaEscritaYVoluntaria?: boolean;
  /** Lo mismo que `confirmoRenunciaEscritaYVoluntaria` (nombre de PL-FTa): cualquiera de las dos lo confirma. */
  constaPorEscrito?: boolean;
}

/** Lo que `terminar` necesita además de la persona y la terminación, dentro de la transacción de quien llama. */
export interface OpcionesDeTerminacion {
  confirmoSinInamovilidad?: boolean;
  confirmoRenunciaEscritaYVoluntaria?: boolean;
  /** Lo mismo, de una persona: queda en el detalle de la auditoría junto con la confirmación general. */
  constaPorEscrito?: boolean;
}

/** Las casillas que se confirmaron, para el detalle de la auditoría de la persona (no dicen nada de la protección). */
function confirmacionesDe(opciones: OpcionesDeTerminacion): Record<string, boolean | string> {
  return {
    ...(opciones.confirmoSinInamovilidad
      ? { confirmoSinInamovilidad: true, versionDeLaCasillaDeInamovilidad: VERSION_DE_LA_CASILLA_DE_INAMOVILIDAD }
      : {}),
    ...(opciones.confirmoRenunciaEscritaYVoluntaria
      ? { confirmoRenunciaEscritaYVoluntaria: true, versionDeLaCasillaDeRenuncia: VERSION_DE_LA_CASILLA_DE_RENUNCIA }
      : {}),
    ...(opciones.constaPorEscrito ? { constaPorEscrito: true } : {}),
  };
}

/** Un contrato indefinido no termina por fin de plazo u obra, ni uno por fecha antes de la fecha pactada. */
export function causaNoCorrespondeAlContrato(relacion: RelacionLaboral, terminacion: TerminacionDeRelacion): boolean {
  const datos = relacion.instantanea();
  const indefinidoConFinDePlazo =
    terminacion.causaDeFin === 'fin_de_plazo_u_obra' && datos.tipoDeContrato === 'indefinido';
  return indefinidoConFinDePlazo || finDePlazoAntesDeLaFechaPactada(datos, terminacion);
}

export class TerminarRelacion {
  private readonly inamovilidad: InamovilidadDeLaTerminacion;
  private readonly rastro: RastroDeIntentosDeTerminacion;

  constructor(private readonly dependencias: DependenciasDeTrabajadores) {
    this.inamovilidad = new InamovilidadDeLaTerminacion(dependencias);
    this.rastro = new RastroDeIntentosDeTerminacion(dependencias);
  }

  /**
   * Termina la relación vigente: cierra su condición vigente en la fecha de fin y deja a la persona fuera de las
   * planillas siguientes. Queda en la auditoría permanente con la relación como estaba.
   * @throws ConfirmacionDeInamovilidadRequerida si no se confirmó que la persona no tiene inamovilidad.
   * @throws ConstanciaDeRenunciaRequerida si es renuncia o mutuo acuerdo y no se confirmó que constan por escrito.
   * @throws TerminacionConProteccionRegistrada si la persona tiene una protección registrada sin autorización (genérico, sin causa).
   * @throws CausaNoCorrespondeAlContrato si el contrato es indefinido y la causa es fin de plazo u obra, o si es a plazo
   *   por fecha y la fecha de fin es anterior a la pactada (§26.6).
   * @throws RelacionEnOtroEstado si no hay relación vigente o la condición vigente empieza después de la fecha de fin.
   * @throws TrabajadorInvalido si la fecha o la causa no valen.
   */
  ejecutar(operador: Operador, datos: Terminacion): Promise<FichaTerminada> {
    if (datos.confirmoSinInamovilidad !== true) throw new ConfirmacionDeInamovilidadRequerida();
    return this.rastro.conRastro(operador, () =>
      this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.terminarYArmarLaFicha(operador, datos)),
    );
  }

  /** Todo lo demás se valida primero; la regla de la protección se decide al final, antes de confirmar (H3). */
  private async terminarYArmarLaFicha(operador: Operador, datos: Terminacion): Promise<FichaTerminada> {
    const { trabajadorId, terminacion, vista } = datos;
    await trabajadorExistente(this.dependencias.trabajadores, trabajadorId);
    await this.dependencias.bloquearPersonas([trabajadorId]);
    const personas = [await this.personaATerminar(datos)];
    const reglas = await this.inamovilidad.revisarCasillas(operador, {
      personas,
      confirmoRenunciaEscritaYVoluntaria: datos.confirmoRenunciaEscritaYVoluntaria,
    });
    const avisos = await this.terminar({ operador, trabajadorId }, terminacion, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: datos.confirmoRenunciaEscritaYVoluntaria,
      constaPorEscrito: datos.constaPorEscrito,
    });
    const fechaDeFin = terminacion.fechaDeFin;
    const protegidas = await this.inamovilidad.decidir(operador, { personas, fechaDeFin, reglas });
    const delProtegido = await this.dejarCierreDeProteccion(trabajadorId, terminacion, protegidas.get(trabajadorId));
    const ficha = await fichaDe(this.dependencias, operador, { trabajadorId, vista });
    return { ...ficha, avisosDeLaTerminacion: [...avisos, ...delProtegido] };
  }

  /** Quién se termina, por qué y con qué relación (la vigente, antes de cerrarla): lo que pide la regla de la protección. */
  private async personaATerminar(datos: Terminacion): Promise<PersonaATerminar> {
    const { trabajadorId, terminacion } = datos;
    const vigente = await this.dependencias.relaciones.vigenteDe(trabajadorId);
    return {
      trabajadorId,
      causa: terminacion.causaDeFin,
      ratificada: Boolean(terminacion.ratificacion),
      consta: datos.constaPorEscrito === true,
      relacionId: vigente?.id.valor ?? null,
    };
  }

  /**
   * Lo mismo que `ejecutar`, dentro de la transacción de quien llama (la terminación de un lote usa una sola) y sin armar
   * la ficha. Con `confirmoSinInamovilidad` el rastro de la auditoría lo lleva en su detalle, con la versión del texto (P-44).
   * No revisa la protección registrada: quien llama la decide **después** de terminar a todas (`dejarCierreDeProteccion`).
   * Devuelve los avisos de la terminación (`terminacion_con_posible_inamovilidad` si la persona es madre).
   * @throws CausaNoCorrespondeAlContrato, RelacionEnOtroEstado, TrabajadorInvalido
   */
  async terminar(
    { operador, trabajadorId }: { operador: Operador; trabajadorId: string },
    terminacion: TerminacionDeRelacion,
    opciones: OpcionesDeTerminacion = {},
  ): Promise<string[]> {
    const { trabajadores, relaciones, consultas, bloquearPersonas } = this.dependencias;
    // La relación se escribe entera: se lee después del candado para no deshacer lo que otro cambió a la vez.
    await bloquearPersonas([trabajadorId]);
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
    await this.auditar(trabajadorId, { ...anterior, ...confirmacionesDe(opciones) });
    await ubicarNovedadesDeDescuentos(this.dependencias, operador, trabajadorId);
    const pasado = terminoPasadoElPlazoPactado(relacion.instantanea(), terminacion.fechaDeFin);
    return this.avisosDe(trabajadorId, { esMadre: trabajador.instantanea().esMadre === true, pasado });
  }

  private async avisosDe(trabajadorId: string, datos: { esMadre: boolean; pasado: boolean }): Promise<string[]> {
    const pendientes = await this.dependencias.relaciones.hayNovedadesDeDescuentosPendientes(trabajadorId);
    return [
      ...(datos.esMadre ? [AVISO_DE_POSIBLE_INAMOVILIDAD] : []),
      ...(datos.pasado ? [AVISO_DE_POSIBLE_CONTRATO_INDEFINIDO] : []),
      ...(pendientes ? [AVISO_DE_DESCUENTOS_PENDIENTES] : []),
    ];
  }

  /**
   * Si la regla de la protección dejó pasar la terminación de una persona con protección registrada, anota su entrada
   * `cerrar` en `planilla.embarazo-y-lactancia` (nunca en la del trabajador, H5) y devuelve el aviso genérico si lo decidió.
   */
  async dejarCierreDeProteccion(
    trabajadorId: string,
    terminacion: TerminacionDeRelacion,
    proteccion: ProteccionAlTerminar | undefined,
  ): Promise<string[]> {
    await this.auditarProteccion(trabajadorId, terminacion, proteccion);
    return proteccion?.conAviso ? [AVISO_DE_PROTECCION_REGISTRADA] : [];
  }

  /** Una entrada `cerrar` por protección en el recurso sensible: quién terminó, cuándo y con qué causa. El registro es el de la protección. */
  private async auditarProteccion(
    trabajadorId: string,
    { causaDeFin, fechaDeFin }: TerminacionDeRelacion,
    proteccion: ProteccionAlTerminar | undefined,
  ): Promise<void> {
    for (const registroId of proteccion?.proteccionIds ?? []) {
      await this.dependencias.auditoria.registrar({
        recurso: RECURSO_DE_PROTECCION,
        registroId,
        accion: 'cerrar',
        anterior: { trabajadorId, causaDeFin, fechaDeFin, autorizada: proteccion?.autorizada === true },
      });
    }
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
    await this.dependencias.condiciones.guardarVigencia(vigente);
  }
}
