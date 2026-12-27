import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  exigirControlesCoherentes,
  topesSubidos,
  type ControlesDeVentas,
  type TopeSubido,
} from '../../../dominio/controles-de-ventas.js';
import type { DependenciasDeControles } from '../../apoyo/controles/dependencias-de-controles.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import type { AutorizacionPrevia, Autorizante } from '../../funciones/segunda-persona.js';
import type { CredencialDeSegundaPersona } from '../../puertos/puertos-de-autorizacion.js';

type DeDevoluciones = 'montoDeDevolucionSinAutorizacion' | 'diasParaAceptarDevoluciones';

/** Los controles escritos; el motivo, si cambia uno auditado; y quien autoriza, si se sube un tope. */
export type PeticionDeControles = Omit<ControlesDeVentas, DeDevoluciones> & {
  montoDeDevolucionSinAutorizacion?: string | undefined;
  diasParaAceptarDevoluciones?: unknown;
  motivo?: string | undefined;
  segundaPersona?: CredencialDeSegundaPersona | undefined;
};

/** Lo guardado; `autoaprobado` si se subió un tope sin otra persona porque nadie más tiene el permiso. */
export type ControlesGuardados = ControlesDeVentas & { autoaprobado?: true };

interface Cambio {
  antes: ControlesDeVentas;
  despues: ControlesDeVentas;
  motivo: string | undefined;
  subidos: TopeSubido[];
  autorizante: Autorizante | null;
}

type Escritos = Omit<PeticionDeControles, 'motivo' | 'segundaPersona'>;

/** Lo que la pantalla no manda se queda como está. */
const completar = (antes: ControlesDeVentas, escritos: Escritos): ControlesDeVentas => ({
  ...antes,
  ...escritos,
  montoDeDevolucionSinAutorizacion: escritos.montoDeDevolucionSinAutorizacion ?? antes.montoDeDevolucionSinAutorizacion,
  diasParaAceptarDevoluciones:
    escritos.diasParaAceptarDevoluciones === undefined
      ? antes.diasParaAceptarDevoluciones
      : (escritos.diasParaAceptarDevoluciones as number | null),
});

/**
 * Guarda los controles de ventas y caja de la empresa (`controles.configurar`, S-23). `configuracion.gestionar` es solo de
 * superacceso, así que los cambia esta ruta propia. Subir el tope del cobro directo o el de gasto pide a otra persona con
 * el mismo permiso (la regla de apagar la caja: sola, queda autoaprobada salvo en el bloqueo de VU-P8). Si algo cambia,
 * audita `configurar` con el antes y el después, y cada variable auditada deja además su rastro permanente con el motivo,
 * todo en la misma transacción. La credencial se verifica antes de abrirla: es lenta.
 */
export class GuardarControles extends CasoDeUsoConFuncion<
  PeticionDeControles,
  ControlesGuardados,
  AutorizacionPrevia | null
> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeControles) {
    super(dependencias.guardia);
  }

  /** Sin los alcances del operador: el rastro de la configuración se une a esta transacción con solo estos datos. */
  protected override contextoDe({ cuentaId, empresaId, usuarioId }: Operador): Operador {
    return { cuentaId, empresaId, usuarioId } as Operador;
  }

  /** Verifica la credencial solo si, según lo guardado ahora, el cambio de verdad sube un tope. */
  protected override async antesDeAbrir(operador: Operador, peticion: PeticionDeControles) {
    const { motivo: _motivo, segundaPersona, ...escritos } = peticion;
    const { configuracion, autorizacion } = this.dependencias;
    const antes = await configuracion.de(operador);
    const controles = completar(antes, escritos);
    exigirControlesCoherentes(controles);
    const topes = topesSubidos(antes, controles);
    if (!topes.length) return null;
    return autorizacion.preparar(operador, { accion: 'subir_tope', topes }, segundaPersona);
  }

  /**
   * @throws ControlesInvalidos si no son coherentes; MotivoDeConfiguracionRequerido si falta el motivo.
   * @throws AutorizacionRequerida, AutorizacionInvalida o AutoaprobacionBloqueada si se sube un tope.
   */
  protected async correr(
    operador: Operador,
    peticion: PeticionDeControles,
    previa: AutorizacionPrevia | null,
  ): Promise<ControlesGuardados> {
    const { motivo, segundaPersona: _segunda, ...escritos } = peticion;
    const { candado, configuracion, autorizacion } = this.dependencias;
    await candado.tomarExclusivo();
    const antes = await configuracion.de(operador);
    const despues = completar(antes, escritos);
    const subidos = topesSubidos(antes, despues);
    const autorizante = subidos.length ? await autorizacion.resolver(operador, previa) : null;
    await this.auditar(operador, { antes, despues, motivo, subidos, autorizante });
    await configuracion.guardar(operador, despues, motivo);
    return autorizante?.autoaprobada ? { ...despues, autoaprobado: true } : despues;
  }

  private async auditar(operador: Operador, cambio: Cambio): Promise<void> {
    const { antes, despues, motivo, subidos, autorizante } = cambio;
    if (JSON.stringify(antes) === JSON.stringify(despues)) return;
    if (autorizante) await this.auditarAutorizacion(operador, subidos, autorizante);
    const autorizacion = autorizante && { ...autorizante, topes: subidos.map(({ nombre }) => nombre) };
    await this.dependencias.auditoria.registrar({
      recurso: 'cuentas-por-cobrar.controles',
      registroId: operador.empresaId,
      accion: 'configurar',
      anterior: { antes, despues, ...(autorizacion ? { autorizacion } : {}) },
      motivo: motivo || null,
    });
  }

  private auditarAutorizacion(operador: Operador, topes: TopeSubido[], autorizante: Autorizante): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'cuentas-por-cobrar.autorizaciones',
      registroId: operador.empresaId,
      accion: 'autorizar',
      anterior: { accion: 'subir_tope', topes, solicitadaPor: operador.usuarioId, ...autorizante },
    });
  }
}
