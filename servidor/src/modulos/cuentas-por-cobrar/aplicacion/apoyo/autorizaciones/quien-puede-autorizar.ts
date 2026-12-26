import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { AccionSolicitable } from '../../../dominio/acciones-autorizables.js';
import { AutoanulacionNoPermitida, AutoaprobacionNoPermitida } from '../../../dominio/errores-de-autorizaciones.js';
import {
  mensajeDeAutorizacionPropia,
  type CasoDeAutorizacion,
  type PersonaQueAutoriza,
} from '../../../dominio/textos-de-quien-autoriza.js';
import type { ConsultasDeAccesosACajas } from '../../puertos/puertos-de-cajas.js';
import type { ConsultasDeAutorizantes } from '../../puertos/puertos-de-autorizaciones.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { Autorizantes, type Contexto } from './autorizantes.js';

export interface DependenciasDeQuienAutoriza {
  accesos: ConsultasDeAccesosACajas;
  autorizantes: ConsultasDeAutorizantes;
  permisosDeUsuario: PermisosDeUsuario;
}

/** Con alguno de estos (o el de la propia acción) se ven los nombres de quienes autorizan. */
const PERMISOS_DE_QUIEN_COBRA = ['cobros.crear', 'cobros.directo', 'pagos.crear', 'ventas.crear'].map(
  (accion) => `cuentas-por-cobrar.${accion}`,
);

export interface SituacionDeQuienPide {
  caso: CasoDeAutorizacion;
  personas: PersonaQueAutoriza[];
  hasta: Date | null;
  comprobada?: boolean;
}

/** En cuál de los casos está quien pide autorizar algo que admite autoaprobación, y quiénes más pueden. */
export class QuienPuedeAutorizar {
  private readonly autorizantes: Autorizantes;

  constructor(private readonly dependencias: DependenciasDeQuienAutoriza) {
    this.autorizantes = new Autorizantes(dependencias);
  }

  async situacionDe(contexto: Contexto): Promise<SituacionDeQuienPide> {
    const otras = await this.autorizantes.otrasQueAutorizan(contexto);
    if (otras.length) return { caso: 'otra', personas: await this.personas(contexto, otras), hasta: null };
    const { permiso } = contexto.regla;
    const suya = permiso && tienePermiso(await this.permisosDe(contexto.operador), permiso);
    if (!suya) return { caso: 'nadie', personas: [], hasta: null };
    const bloqueo = await this.autorizantes.bloqueadaHasta(contexto);
    if (!bloqueo) return { caso: 'sola', personas: [], hasta: null };
    return { caso: 'bloqueada', personas: [], ...bloqueo };
  }

  /** El rechazo de autorizarse habiendo otra persona, con su nombre; cualquier otro error se devuelve igual. */
  async conNombres(error: unknown, contexto: Contexto, accion: AccionSolicitable): Promise<unknown> {
    const anulacion = error instanceof AutoanulacionNoPermitida;
    if (!anulacion && !(error instanceof AutoaprobacionNoPermitida)) return error;
    if (contexto.regla.soloOtraPersona) return error;
    const personas = await this.personas(contexto, await this.autorizantes.otrasQueAutorizan(contexto));
    if (!personas.length) return error;
    const mensaje = mensajeDeAutorizacionPropia(accion, personas);
    return anulacion ? new AutoanulacionNoPermitida(mensaje) : new AutoaprobacionNoPermitida(mensaje);
  }

  private permisosDe({ usuarioId, cuentaId }: Operador) {
    return this.dependencias.permisosDeUsuario.enCuenta(usuarioId, cuentaId);
  }

  /** Vacía si quien pide no puede cobrar: no le toca saber quién tiene el permiso. */
  private async personas({ operador, regla }: Contexto, ids: string[]): Promise<PersonaQueAutoriza[]> {
    const asignaciones = await this.permisosDe(operador);
    const permisos = regla.permiso ? [...PERMISOS_DE_QUIEN_COBRA, regla.permiso] : PERMISOS_DE_QUIEN_COBRA;
    if (!permisos.some((permiso) => tienePermiso(asignaciones, permiso))) return [];
    const { autorizantes } = this.dependencias;
    const nombres = await autorizantes.nombresDe(ids);
    const puestas = await unoPorUno(nombres, ({ id }) => autorizantes.usaContrasenaPuestaPorOtro(id));
    return nombres.map(({ nombre }, posicion) => ({ nombre, debeCambiarContrasena: puestas[posicion]! }));
  }
}
