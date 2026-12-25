import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisosDeLaCorreccion,
  exigirCorreccionDeInicio,
  type AvisoDeCorreccion,
} from '../../../dominio/correccion-de-inicio.js';
import { TrabajadorInvalido } from '../../../dominio/errores-de-trabajador.js';
import { primerDiaDelMes } from '../../../dominio/periodos-de-planilla.js';
import type { RelacionLaboral } from '../../../dominio/relacion-laboral.js';
import { exigirMayorDeEdad } from '../../../dominio/reglas-de-trabajador.js';
import type { CondicionDto, FichaDeTrabajador, RelacionDto, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import type { CorreccionDeInicio, PlanillasDeLaRelacion } from '../../puertos/correccion-de-inicio.js';
import { relacionDeLaPersona } from './corregir-antiguedad.js';
import {
  fichaDe,
  RECURSO_DE_CONDICIONES,
  RECURSO_DE_TRABAJADORES,
  trabajadorExistente,
  type DependenciasDeTrabajadores,
} from './dependencias-de-trabajadores.js';

const LARGO_MINIMO_DEL_MOTIVO = 10;

export interface CorreccionSolicitada {
  trabajadorId: string;
  relacionId: string;
  fechaDeInicio: string;
  motivo: string;
  confirmaQueQuitaTiempo: boolean;
  vista: VistaDelTrabajador;
}

export type DependenciasDeLaCorreccion = DependenciasDeTrabajadores & { correccion: CorreccionDeInicio };

export type FichaConAdvertencias = FichaDeTrabajador & { advertencias: AvisoDeCorreccion[] };

/** La relación como estaba, con sus condiciones de la más antigua a la más reciente. */
interface Antes {
  relacion: RelacionLaboral;
  dto: RelacionDto;
  condiciones: CondicionDto[];
  planillas: PlanillasDeLaRelacion;
}

export class CorregirFechaDeInicio {
  constructor(private readonly dependencias: DependenciasDeLaCorreccion) {}

  /**
   * Corrige una fecha de ingreso mal escrita en la relación vigente (PL-CU-FI): mueve la relación y su primera condición,
   * y deja en la auditoría cómo estaban. La misma fecha no cambia nada.
   * @throws RecursoNoEncontrado si la relación no es de la persona o no se ve.
   * @throws CorreccionDeInicioNoPermitida si hay recibos vigentes o registros que quedarían fuera.
   * @throws ConfirmacionDeInicioRequerida al atrasar sin confirmar.
   */
  ejecutar(operador: Operador, solicitud: CorreccionSolicitada): Promise<FichaConAdvertencias> {
    if (solicitud.motivo.trim().length < LARGO_MINIMO_DEL_MOTIVO) {
      throw new TrabajadorInvalido('Diga el motivo de corregir la fecha de ingreso (de 10 letras en adelante).');
    }
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const antes = await this.leer(solicitud);
      const sinCambio = antes.dto.fechaDeInicio === solicitud.fechaDeInicio;
      const advertencias = sinCambio ? [] : await this.corregir(operador, solicitud, antes);
      return { ...(await fichaDe(this.dependencias, operador, solicitud)), advertencias };
    });
  }

  /** Primero las planillas y luego la persona, en el orden en que bloquea el cálculo; después se lee lo vigente. */
  private async leer({ trabajadorId, relacionId, fechaDeInicio }: CorreccionSolicitada): Promise<Antes> {
    const { correccion, consultas, bloquearPersonas } = this.dependencias;
    await relacionDeLaPersona(this.dependencias, { trabajadorId, relacionId });
    const planillas = await correccion.preparar(relacionId, fechaDeInicio);
    await bloquearPersonas([trabajadorId]);
    const relacion = await relacionDeLaPersona(this.dependencias, { trabajadorId, relacionId });
    const dto = (await consultas.relacionesDe(trabajadorId)).find(({ id }) => id === relacionId)!;
    const condiciones = (await consultas.condicionesDe(trabajadorId))
      .filter((condicion) => condicion.relacionId === relacionId)
      .sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde));
    return { relacion, dto, condiciones, planillas };
  }

  private async corregir(operador: Operador, solicitud: CorreccionSolicitada, antes: Antes) {
    const { fechaDeInicio, relacionId } = solicitud;
    const { correccion, relaciones, reloj, trabajadores } = this.dependencias;
    const fechaDeCorte = await correccion.fechaDeCorteDelSaldo(relacionId);
    await this.exigirQueSePueda(solicitud, antes, fechaDeCorte);
    const persona = await trabajadorExistente(trabajadores, solicitud.trabajadorId);
    exigirMayorDeEdad(persona.instantanea().fechaDeNacimiento, fechaDeInicio);
    antes.relacion.corregirInicio(fechaDeInicio, await reloj.hoy(operador));
    await relaciones.guardar(antes.relacion);
    const [primera] = antes.condiciones;
    if (primera) await correccion.moverCondicion(primera.id, fechaDeInicio);
    await this.auditar(solicitud, antes);
    return this.avisos(solicitud, antes, fechaDeCorte !== null);
  }

  private async exigirQueSePueda(solicitud: CorreccionSolicitada, antes: Antes, fechaDeCorte: string | null) {
    const { fechaDeInicio: nueva, relacionId, confirmaQueQuitaTiempo } = solicitud;
    exigirCorreccionDeInicio({
      actual: antes.dto.fechaDeInicio,
      nueva,
      reciboEn: antes.planillas.reciboEn,
      primeraCondicion: antes.condiciones[0]?.vigenteDesde ?? null,
      segundoCambio: antes.condiciones[1]?.vigenteDesde ?? null,
      registros: await this.dependencias.correccion.registrosAntesDe(relacionId, nueva),
      fechaDeCorte,
      confirmaQueQuitaTiempo,
    });
  }

  private async auditar(solicitud: CorreccionSolicitada, antes: Antes): Promise<void> {
    const { auditoria, consultas } = this.dependencias;
    const { trabajadorId, relacionId, fechaDeInicio } = solicitud;
    const motivo = solicitud.motivo.trim();
    const despues = (await consultas.relacionesDe(trabajadorId)).find(({ id }) => id === relacionId);
    await auditoria.registrar({
      recurso: RECURSO_DE_TRABAJADORES,
      registroId: trabajadorId,
      accion: 'corregir',
      anterior: { antes: antes.dto, despues },
      motivo,
    });
    const [primera] = antes.condiciones;
    if (!primera) return;
    await auditoria.registrar({
      recurso: RECURSO_DE_CONDICIONES,
      registroId: primera.id,
      accion: 'corregir',
      anterior: primera,
      motivo: `Fecha de ingreso corregida al ${fechaDeInicio}: ${motivo}`.slice(0, 300),
    });
  }

  private async avisos(solicitud: CorreccionSolicitada, antes: Antes, conSaldoInicial: boolean) {
    const actual = antes.dto.fechaDeInicio;
    const nueva = solicitud.fechaDeInicio;
    return avisosDeLaCorreccion({
      actual,
      nueva,
      contratoEscrito: antes.dto.contratoEscrito,
      conSaldoInicial,
      mesesDeclarados: await this.dependencias.correccion.mesesDeclarados([
        ...new Set([primerDiaDelMes(actual), primerDiaDelMes(nueva)]),
      ]),
      cubrePeriodoAprobado: antes.planillas.cubrePeriodoAprobado,
    });
  }
}
