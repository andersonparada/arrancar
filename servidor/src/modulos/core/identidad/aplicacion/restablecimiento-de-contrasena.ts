import type { Auditoria } from '../../compartido/aplicacion/auditoria.js';
import type { ContextoEmpresa } from '../../compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import type { Usuario } from '../dominio/usuario.js';
import { auditarContrasena } from './auditoria-de-contrasena.js';
import type { ClaseDeCambioAjeno } from './contrasena-ajena.js';
import type { AvisoAlPropietario } from './puertos/aviso-al-propietario.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  aviso: AvisoAlPropietario;
  auditoria: Auditoria;
}

export interface RestablecimientoHecho {
  clase: Exclude<ClaseDeCambioAjeno, 'ajena'>;
  usuario: Usuario;
  motivo: string;
  otras: readonly ContextoEmpresa[];
}

export type ConsecuenciasDelRestablecimiento = Record<string, boolean>;

/** Avisa al propietario o dueño al que otro le restableció la contraseña y lo deja anotado en cada cuenta suya. */
export class RestablecimientoDeContrasena {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Dentro de la unidad de trabajo en curso.
   * @returns lo que la auditoría de la cuenta activa debe decir; las demás cuentas se anotan aquí.
   */
  async ejecutar(operador: Operador, hecho: RestablecimientoHecho): Promise<ConsecuenciasDelRestablecimiento> {
    const consecuencias = await this.avisar(operador, hecho);
    if (hecho.clase !== 'recuperacion') return consecuencias;
    for (const otra of hecho.otras) await this.anotarEn(operador, otra, hecho);
    return consecuencias;
  }

  private async avisar(
    operador: Operador,
    { clase, usuario, motivo }: RestablecimientoHecho,
  ): Promise<ConsecuenciasDelRestablecimiento> {
    const porSoporte = clase === 'recuperacion';
    const suceso = porSoporte ? 'recuperacion' : 'restablecida_por_la_empresa';
    const avisadoPorCorreo = await this.dependencias.aviso.avisar(operador, { suceso, usuario, motivo });
    return { [porSoporte ? 'recuperacion' : 'deDuenoPorLaEmpresa']: true, avisadoPorCorreo };
  }

  private anotarEn(operador: Operador, otra: ContextoEmpresa, hecho: RestablecimientoHecho): Promise<void> {
    const { unidadDeTrabajo, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutarEnOtraCuenta(otra, async () => {
      const alli = { ...otra, esSuperacceso: operador.esSuperacceso };
      const detalle = { porSiMismo: false, ...(await this.avisar(alli, hecho)) };
      await auditarContrasena(auditoria, { usuario: hecho.usuario, motivo: hecho.motivo, detalle });
    });
  }
}
