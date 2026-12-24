import type { Auditoria } from '../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import {
  AutoaprobacionBloqueada,
  AutorizacionInvalida,
  AutorizacionRequerida,
} from '../../dominio/errores-de-funciones.js';
import type { CambiosDeFunciones } from '../../dominio/funciones-de-empresa.js';
import { exento, type GuardiaDeFunciones } from '../guardia-de-funciones.js';
import type {
  CredencialDeSegundaPersona,
  NovedadesDeAcceso,
  PerdidasDeAcceso,
} from '../puertos/puertos-de-autorizacion.js';
import type { LimiteDeFallosPorUsuario } from './limite-de-fallos-por-usuario.js';
import { SegundaPersona, type AutorizacionPrevia, type Autorizante } from './segunda-persona.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  segundaPersona: SegundaPersona;
  perdidas: PerdidasDeAcceso;
  novedades: NovedadesDeAcceso;
  /** El permiso con el que se autoriza. */
  permiso: string;
  limite: LimiteDeFallosPorUsuario;
  auditoria: Auditoria;
}

/** Días sin autoaprobar después de que alguien perdió acceso (§24.8-M.4). */
export const DIAS_SIN_AUTOAPROBAR = 30;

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
    cambios: CambiosDeFunciones,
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
      if (error instanceof AutorizacionInvalida) await this.registrarFallo(operador, cambios, credencial.usuario);
      throw error;
    }
  }

  /** Quien acaba de ser creado, de recibir el permiso o de que le pongan la contraseña no autoriza (§24.8-K). */
  private async exigirQueNoSeaReciente(operador: Operador, autorizante: string | null): Promise<void> {
    if (!autorizante) return;
    const { guardia, novedades, permiso } = this.dependencias;
    const consulta = { usuarioId: autorizante, permiso, dias: DIAS_SIN_AUTOAPROBAR };
    const reciente = await guardia.ejecutar(operador, exento('Lectura de la auditoría en su propia transacción'), () =>
      novedades.huboNovedadReciente(consulta),
    );
    if (reciente) throw new AutorizacionInvalida();
  }

  /** Dentro de la transacción y con el candado tomado. */
  async resolver(operador: Operador, previa: AutorizacionPrevia | null): Promise<Autorizante> {
    if (!previa) throw new AutorizacionRequerida();
    const autorizante = SegundaPersona.resolver(operador.usuarioId, previa);
    // Soporte no opera: alguien de la empresa tiene que autorizar lo que él apague.
    if (autorizante.autoaprobada && operador.esSuperacceso) throw new AutorizacionRequerida();
    if (autorizante.autoaprobada && (await this.dependencias.perdidas.huboPerdidaReciente(DIAS_SIN_AUTOAPROBAR))) {
      throw new AutoaprobacionBloqueada(DIAS_SIN_AUTOAPROBAR);
    }
    return autorizante;
  }

  private async registrarFallo(operador: Operador, cambios: CambiosDeFunciones, usuario: string): Promise<void> {
    const { guardia, limite, auditoria } = this.dependencias;
    limite.registrarFallo(usuario);
    await guardia.ejecutar(operador, exento('Deja el fallo en su propia transacción; no usa funciones'), () =>
      auditoria.registrar({
        recurso: 'cuentas-por-cobrar.autorizaciones',
        registroId: operador.empresaId,
        accion: 'autorizar_fallida',
        anterior: {
          accion: 'apagar_funcion',
          apaga: cambios.apaga,
          solicitadaPor: operador.usuarioId,
          usuarioIntentado: usuario.slice(0, 64),
        },
      }),
    );
  }
}
