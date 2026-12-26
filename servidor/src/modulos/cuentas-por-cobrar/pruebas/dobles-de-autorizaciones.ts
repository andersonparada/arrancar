import { CredencialIncorrecta } from '../../core/identidad/dominio/errores.js';
import type { AsignacionesDelUsuario } from '../../core/identidad/aplicacion/permisos-efectivos.js';
import type { PermisosDeUsuario } from '../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type {
  CredencialAVerificar,
  VerificadorDeCredencial,
} from '../../core/identidad/aplicacion/puertos/verificador-de-credencial.js';
import type {
  AutorizacionConsumida,
  AutorizacionEmitida,
  AutorizacionesDeCaja,
  ConsultasDeAutorizantes,
  ConsumoDeAutorizacion,
  NuevaAutorizacionDeCaja,
  PerdidaDeAcceso,
} from '../aplicacion/puertos/puertos-de-autorizaciones.js';

/** Las credenciales que existen: usuario → contraseña e id. */
export class VerificadorEnMemoria implements VerificadorDeCredencial {
  readonly cuentas = new Map<string, { contrasena: string; id: string }>();
  readonly llamadas: CredencialAVerificar[] = [];

  async verificar(credencial: CredencialAVerificar): Promise<string> {
    this.llamadas.push(credencial);
    const cuenta = this.cuentas.get(credencial.usuario);
    if (!cuenta || cuenta.contrasena !== credencial.contrasena) throw new CredencialIncorrecta();
    if (!(await credencial.perteneceALaEmpresa(cuenta.id))) throw new CredencialIncorrecta();
    return cuenta.id;
  }
}

/** Lo que cada usuario tiene asignado en la cuenta: sin entrada, no tiene nada. */
export class PermisosEnMemoria implements PermisosDeUsuario {
  readonly asignaciones = new Map<string, AsignacionesDelUsuario>();

  darPermisos(usuarioId: string, permisos: string[]): void {
    this.asignaciones.set(usuarioId, {
      roles: [{ rolId: 'r', nombre: 'Rol', accesoTotal: false, permisos }],
      directos: [],
    });
  }

  async enCuenta(usuarioId: string): Promise<AsignacionesDelUsuario> {
    return this.asignaciones.get(usuarioId) ?? { roles: [], directos: [] };
  }
}

/** Las autorizaciones emitidas; se gastan una sola vez. */
export class AutorizacionesDeCajaEnMemoria implements AutorizacionesDeCaja {
  readonly emitidas: Array<NuevaAutorizacionDeCaja & { id: string; usada: boolean }> = [];

  async emitir(nueva: NuevaAutorizacionDeCaja): Promise<AutorizacionEmitida> {
    const id = crypto.randomUUID();
    this.emitidas.push({ ...nueva, id, usada: false });
    return { id, expiraEn: new Date('2026-11-30T12:02:00.000Z') };
  }

  async consumir(consumo: ConsumoDeAutorizacion): Promise<AutorizacionConsumida | null> {
    const fila = this.emitidas.find(
      (emitida) =>
        emitida.id === consumo.autorizacionId &&
        emitida.accion === consumo.accion &&
        emitida.cajaId === consumo.cajaId &&
        emitida.solicitadaPor === consumo.solicitadaPor &&
        emitida.hashDeOperacion === consumo.hashDeOperacion &&
        emitida.monto === consumo.monto &&
        !emitida.usada,
    );
    if (!fila) return null;
    fila.usada = true;
    return { autorizadaPor: fila.autorizadaPor, autoaprobada: fila.autoaprobada };
  }
}

/** Quiénes trabajan en la empresa y a quién se le quitó un acceso hace poco. */
export class AutorizantesEnMemoria implements ConsultasDeAutorizantes {
  activos: string[] = [];
  /** Se les quitó una caja: cuentan si siguen activos y con el permiso. */
  quitados: string[] = [];
  /** Perdieron la empresa, el rol, el permiso o fueron inactivados: cuentan siempre. */
  bajas: Array<string | null> = [];

  async usuariosActivosDeLaEmpresa(): Promise<string[]> {
    return this.activos;
  }

  conContrasenaPuesta: string[] = [];

  async usaContrasenaPuestaPorOtro(usuarioId: string): Promise<boolean> {
    return this.conContrasenaPuesta.includes(usuarioId);
  }

  async perdidasDeAccesoEnLosUltimosDias(): Promise<PerdidaDeAcceso[]> {
    return [
      ...this.quitados.map((usuarioId) => this.perdida(usuarioId, true)),
      ...this.bajas.map((usuarioId) => this.perdida(usuarioId, false)),
    ];
  }

  /** El día en que se quitaron los accesos. */
  quitadaEn = new Date('2026-12-20T18:00:00Z');

  private perdida(usuarioId: string | null, soloSiSigueConPermiso: boolean): PerdidaDeAcceso {
    return { usuarioId, soloSiSigueConPermiso, quitadaEn: this.quitadaEn };
  }

  nombres: Record<string, string> = {};

  async nombresDe(usuarioIds: readonly string[]): Promise<{ id: string; nombre: string }[]> {
    return usuarioIds.map((id) => ({ id, nombre: this.nombres[id] ?? 'Otra Persona' }));
  }
}
