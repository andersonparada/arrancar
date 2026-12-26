import type { Auditoria } from '../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { DIAS_DE_BLOQUEO_DE_AUTOAPROBACION } from '../../dominio/acciones-autorizables.js';
import { AutoaprobacionBloqueada } from '../../dominio/errores-de-autorizaciones.js';
import { AutorizacionInvalida, AutorizacionRequerida } from '../../dominio/errores-de-funciones.js';
import { bloqueoPorPerdidas } from '../../dominio/perdidas-de-autorizacion.js';
import { exento, type GuardiaDeFunciones } from '../guardia-de-funciones.js';
import type { CredencialDeSegundaPersona, NovedadesDeAcceso } from '../puertos/puertos-de-autorizacion.js';
import type { ConsultasDeAutorizantes } from '../puertos/puertos-de-autorizaciones.js';
import type { LimiteDeFallosPorUsuario } from './limite-de-fallos-por-usuario.js';
import { SegundaPersona, type AutorizacionPrevia, type Autorizante } from './segunda-persona.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  segundaPersona: SegundaPersona;
  perdidas: Pick<ConsultasDeAutorizantes, 'perdidasDeAccesoEnLosUltimosDias'>;
  novedades: NovedadesDeAcceso;
  /** El permiso con el que se autoriza. */
  permiso: string;
  limite: LimiteDeFallosPorUsuario;
  auditoria: Auditoria;
  /** Cómo se nombra lo que se autoriza, si no es apagar una función. */
  textos?: { requerida: string };
}

/** Lo que se quiere autorizar, tal como queda en la auditoría de un intento fallido. */
export type OperacionPorAutorizar = { accion: string } & Record<string, unknown>;

/**
 * Todo lo que rodea a la segunda persona de `CambiarFunciones`: verifica la credencial **antes** de la transacción,
 * limita y audita los fallos (en su propia transacción, para que sobrevivan al rechazo) y, ya dentro de la
 * transacción, aplica la regla de quién autoriza y el bloqueo de la autoaprobación.
 */
export class PreparadorDeAutorizacion {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws AutorizacionInvalida (y deja el fallo auditado) o DemasiadosIntentosDeAutorizacion. */
  async preparar(
    operador: Operador,
    operacion: OperacionPorAutorizar,
    credencial?: CredencialDeSegundaPersona,
  ): Promise<AutorizacionPrevia> {
    const { segundaPersona, limite } = this.dependencias;
    if (!credencial) return segundaPersona.preparar(operador);
    limite.exigirDisponible(credencial.usuario);
    try {
      const previa = await segundaPersona.preparar(operador, credencial);
      await this.exigirQueNoSeaReciente(operador, previa.autorizadaPor);
      return previa;
    } catch (error) {
      if (error instanceof AutorizacionInvalida) await this.registrarFallo(operador, operacion, credencial.usuario);
      throw error;
    }
  }

  /** Quien acaba de ser creado, de recibir el permiso o de que le pongan la contraseña no autoriza (§24.8-K). */
  private async exigirQueNoSeaReciente(operador: Operador, autorizante: string | null): Promise<void> {
    if (!autorizante) return;
    const { guardia, novedades, permiso } = this.dependencias;
    const consulta = { usuarioId: autorizante, permiso, dias: DIAS_DE_BLOQUEO_DE_AUTOAPROBACION };
    const reciente = await guardia.ejecutar(operador, exento('Lectura de la auditoría en su propia transacción'), () =>
      novedades.huboNovedadReciente(consulta),
    );
    if (reciente) throw new AutorizacionInvalida();
  }

  /**
   * Dentro de la transacción y con el candado tomado. Quien se autoriza solo no puede si hace poco otra persona dejó de
   * poder autorizar esto en la empresa (la misma regla de las demás ventanas, VU-P8).
   * @throws AutorizacionRequerida o AutoaprobacionBloqueada.
   */
  async resolver(operador: Operador, previa: AutorizacionPrevia | null): Promise<Autorizante> {
    const autorizante = this.quienAutoriza(operador, previa);
    if (autorizante.autoaprobada) await this.exigirSinPerdidaReciente(operador);
    return autorizante;
  }

  private async exigirSinPerdidaReciente({ usuarioId }: Operador): Promise<void> {
    const { perdidas, permiso } = this.dependencias;
    const consulta = { dias: DIAS_DE_BLOQUEO_DE_AUTOAPROBACION, permiso, verTodas: null };
    const todas = await perdidas.perdidasDeAccesoEnLosUltimosDias(consulta);
    const bloqueo = bloqueoPorPerdidas(todas.filter((perdida) => perdida.usuarioId !== usuarioId));
    if (bloqueo) throw new AutoaprobacionBloqueada(bloqueo);
  }

  /** @throws AutorizacionRequerida si falta la otra persona. */
  private quienAutoriza(operador: Operador, previa: AutorizacionPrevia | null): Autorizante {
    const { textos } = this.dependencias;
    if (!previa || (previa.hayOtras && !previa.autorizadaPor)) throw new AutorizacionRequerida(textos?.requerida);
    const autorizante = SegundaPersona.resolver(operador.usuarioId, previa);
    // Soporte no opera: alguien de la empresa tiene que autorizar lo que él apague o suba.
    if (autorizante.autoaprobada && operador.esSuperacceso) throw new AutorizacionRequerida(textos?.requerida);
    return autorizante;
  }

  private async registrarFallo(operador: Operador, operacion: OperacionPorAutorizar, usuario: string): Promise<void> {
    const { guardia, limite, auditoria } = this.dependencias;
    limite.registrarFallo(usuario);
    await guardia.ejecutar(operador, exento('Deja el fallo en su propia transacción; no usa funciones'), () =>
      auditoria.registrar({
        recurso: 'cuentas-por-cobrar.autorizaciones',
        registroId: operador.empresaId,
        accion: 'autorizar_fallida',
        anterior: { ...operacion, solicitadaPor: operador.usuarioId, usuarioIntentado: usuario.slice(0, 64) },
      }),
    );
  }
}
