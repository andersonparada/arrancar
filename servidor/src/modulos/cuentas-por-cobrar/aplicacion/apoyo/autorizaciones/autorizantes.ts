import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { DIAS_DE_BLOQUEO_DE_AUTOAPROBACION, type ReglaDeAccion } from '../../../dominio/acciones-autorizables.js';
import { exigirQueSePuedaAutoaprobar } from '../../../dominio/autoaprobacion.js';
import {
  AutorizadorCobroElDinero,
  AutorizadorConContrasenaPuesta,
  AutorizadorSinAccesoALaCaja,
  AutorizadorSinPermiso,
} from '../../../dominio/errores-de-autorizaciones.js';
import type { CajaDto } from '../../dto/caja.dto.js';
import type { ConsultasDeAccesosACajas } from '../../puertos/puertos-de-cajas.js';
import type { ConsultasDeAutorizantes, PerdidaDeAcceso } from '../../puertos/puertos-de-autorizaciones.js';
import { tienePermiso } from '../../tiene-permiso.js';
import { veTodasLasCajas } from '../../ve-todas-las-cajas.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

interface Dependencias {
  accesos: ConsultasDeAccesosACajas;
  autorizantes: ConsultasDeAutorizantes;
  permisosDeUsuario: PermisosDeUsuario;
}

/** La operación que se quiere autorizar y quién la pide. */
export interface Contexto {
  operador: Operador;
  caja: Pick<CajaDto, 'id' | 'clase'>;
  regla: ReglaDeAccion;
}

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Responde quién puede autorizar en una caja y si quien pide puede autorizarse a sí mismo (§4.8, §24.8-M). */
export class Autorizantes {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws AutorizadorSinAccesoALaCaja si no trabaja en la empresa o no usa la caja.
   * @throws AutorizadorSinPermiso si le falta el permiso de la acción.
   */
  async exigirQuePuedaAutorizar(contexto: Contexto, usuarioId: string): Promise<void> {
    await this.exigirPersonaQueSirva(contexto, usuarioId);
    const asignaciones = await this.dependencias.permisosDeUsuario.enCuenta(usuarioId, contexto.operador.cuentaId);
    if (contexto.regla.permiso && !tienePermiso(asignaciones, contexto.regla.permiso))
      throw new AutorizadorSinPermiso();
    exigirCadaGrupo(contexto.regla, asignaciones);
    if (!(await this.usaLaCaja(contexto, usuarioId))) throw new AutorizadorSinAccesoALaCaja();
  }

  /** @throws AutorizacionRechazada si quien pide no puede autorizarse a sí mismo. */
  exigirQueSePuedaAutoaprobar(contexto: Contexto): Promise<void> {
    return exigirQueSePuedaAutoaprobar(contexto.regla, {
      hayOtrasPersonas: () => this.hayOtrasPersonas(contexto),
      bloqueadaHasta: () => this.bloqueadaHasta(contexto),
    });
  }

  /** Si otra persona, además de quien pide, puede autorizar esa acción en la caja. */
  hayQuienAutorice(contexto: Contexto): Promise<boolean> {
    return this.hayOtrasPersonas(contexto);
  }

  /** Las otras personas activas que pueden autorizar esa acción en la caja. */
  async otrasQueAutorizan(contexto: Contexto): Promise<string[]> {
    return this.otrasQuePuedenAutorizar(contexto, await this.otrasActivas(contexto));
  }

  /**
   * Quien perdió el acceso o el permiso hace poco deja a quien pide «solo» a la fuerza, aunque ya no esté (VU-P8): no se
   * autoaprueba hasta que pasen los días desde la última pérdida. `null` si no hay bloqueo.
   */
  async bloqueadaHasta(contexto: Contexto): Promise<Date | null> {
    const perdidas = await this.perdidasQueCuentan(contexto);
    if (!perdidas.length) return null;
    const ultima = Math.max(...perdidas.map(({ quitadaEn }) => quitadaEn.getTime()));
    return new Date(ultima + DIAS_DE_BLOQUEO_DE_AUTOAPROBACION * MILISEGUNDOS_POR_DIA);
  }

  /**
   * Quienes vendieron o cobraron solo quedan vetados si otra persona activa, incluida quien pide, puede autorizar
   * (CXC-DG-A, «No se cobró»).
   */
  async vetadosQueRigen(contexto: Contexto, candidatos: readonly string[]): Promise<string[]> {
    const activas = await this.dependencias.autorizantes.usuariosActivosDeLaEmpresa();
    const otras = activas.filter((usuarioId) => !candidatos.includes(usuarioId));
    return (await this.otrasQuePuedenAutorizar(contexto, otras)).length > 0 ? [...candidatos] : [];
  }

  /** En la caja directa nadie la tiene asignada (todos la ven): basta trabajar en la empresa (§24.8-M.3). */
  private async usaLaCaja({ caja, operador }: Contexto, usuarioId: string): Promise<boolean> {
    if (caja.clase === 'directa') return true;
    if (await this.dependencias.accesos.tieneAsignada(usuarioId, caja.id)) return true;
    return veTodasLasCajas(await this.dependencias.permisosDeUsuario.enCuenta(usuarioId, operador.cuentaId));
  }

  private async hayOtrasPersonas(contexto: Contexto): Promise<boolean> {
    return (await this.otrasQueAutorizan(contexto)).length > 0;
  }

  private async perdidasQueCuentan(contexto: Contexto): Promise<PerdidaDeAcceso[]> {
    const { operador, regla } = contexto;
    if (!regla.permiso) return [];
    const perdidas = await this.dependencias.autorizantes.perdidasDeAccesoEnLosUltimosDias({
      dias: DIAS_DE_BLOQUEO_DE_AUTOAPROBACION,
      permiso: regla.permiso,
    });
    const deOtras = perdidas.filter((perdida) => perdida.usuarioId !== operador.usuarioId);
    const siguen = await this.conPermisoTodavia(
      contexto,
      deOtras.filter((perdida) => perdida.soloSiSigueConPermiso),
    );
    return deOtras.filter((perdida) => !perdida.soloSiSigueConPermiso || siguen.includes(perdida.usuarioId ?? ''));
  }

  private async conPermisoTodavia(contexto: Contexto, perdidas: PerdidaDeAcceso[]): Promise<string[]> {
    if (!perdidas.length) return [];
    const activas = new Set(await this.otrasActivas(contexto));
    const candidatas = [...new Set(perdidas.map((perdida) => perdida.usuarioId))].filter(
      (usuarioId): usuarioId is string => usuarioId !== null && activas.has(usuarioId),
    );
    return this.conElPermiso(contexto, candidatas);
  }

  private async otrasActivas({ operador }: Contexto): Promise<string[]> {
    const activas = await this.dependencias.autorizantes.usuariosActivosDeLaEmpresa();
    return activas.filter((usuarioId) => usuarioId !== operador.usuarioId);
  }

  private async otrasQuePuedenAutorizar(contexto: Contexto, usuarioIds: string[]): Promise<string[]> {
    const sinVeto = usuarioIds.filter((usuarioId) => !contexto.regla.vetados?.includes(usuarioId));
    const conPermiso = await this.conElPermiso(contexto, sinVeto);
    const usan = await unoPorUno(conPermiso, (usuarioId) => this.usaLaCaja(contexto, usuarioId));
    return conPermiso.filter((_, posicion) => usan[posicion]);
  }

  private async conElPermiso({ operador, regla }: Contexto, usuarioIds: string[]): Promise<string[]> {
    const { permiso } = regla;
    if (!permiso) return [];
    const asignaciones = await unoPorUno(usuarioIds, (usuarioId) =>
      this.dependencias.permisosDeUsuario.enCuenta(usuarioId, operador.cuentaId),
    );
    return usuarioIds.filter((_, posicion) => tienePermiso(asignaciones[posicion]!, permiso));
  }

  private async exigirPersonaQueSirva(
    { regla }: Parameters<Autorizantes['exigirQuePuedaAutorizar']>[0],
    usuarioId: string,
  ) {
    const { accesos, autorizantes } = this.dependencias;
    if (!(await accesos.trabajaEnLaEmpresa(usuarioId))) throw new AutorizadorSinAccesoALaCaja();
    if (await autorizantes.usaContrasenaPuestaPorOtro(usuarioId)) throw new AutorizadorConContrasenaPuesta();
    if (regla.vetados?.includes(usuarioId)) throw new AutorizadorCobroElDinero();
  }
}

/** De cada grupo de permisos que exige la operación, quien autoriza tiene al menos uno. */
function exigirCadaGrupo({ exigencias = [] }: ReglaDeAccion, asignaciones: Parameters<typeof tienePermiso>[0]): void {
  const faltaUno = (grupo: readonly string[]) => !grupo.some((permiso) => tienePermiso(asignaciones, permiso));
  if (exigencias.some(faltaUno)) throw new AutorizadorSinPermiso();
}
