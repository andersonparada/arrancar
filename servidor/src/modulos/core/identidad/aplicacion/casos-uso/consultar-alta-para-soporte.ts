import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../compartido/dominio/identificador.js';
import type { ContrasenaAjena } from '../contrasena-ajena.js';
import type { AltaParaSoporteDto } from '../dto/usuario.dto.js';
import { otrasCuentasDelUsuario } from '../otras-cuentas-del-usuario.js';
import type { EmpresasDeLaSesion } from '../puertos/empresas-de-la-sesion.js';
import type { PropietariosDeLaCuenta } from '../puertos/propietarios-de-la-cuenta.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: Pick<RepositorioUsuarios, 'pertenenciaEn'>;
  propietarios: PropietariosDeLaCuenta;
  ajena: ContrasenaAjena;
  empresas: Pick<EmpresasDeLaSesion, 'disponiblesPara'>;
}

/**
 * Lo que soporte necesita para no ofrecer lo que se le va a negar: si el alta de la cuenta terminó y, si terminó, a
 * quién le puede restablecer la contraseña (SOP-1d).
 */
export class ConsultarAltaParaSoporte {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<AltaParaSoporteDto> {
    const { unidadDeTrabajo, propietarios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const altaTerminada = await propietarios.estaTerminada(operador.cuentaId);
      return { altaTerminada, recuperables: altaTerminada ? await this.recuperables(operador) : [] };
    });
  }

  private async recuperables(operador: Operador): Promise<string[]> {
    const candidatos = await this.dependencias.propietarios.recuperablesPorSoporte(operador.cuentaId);
    const recuperables: string[] = [];
    for (const usuarioId of candidatos) {
      if (await this.enTodasSusCuentas(operador, usuarioId)) recuperables.push(usuarioId);
    }
    return recuperables;
  }

  /** La regla de la cuenta activa no basta para quien además trabaja en otras. */
  private async enTodasSusCuentas(operador: Operador, usuarioId: string): Promise<boolean> {
    const { repositorio, empresas, ajena } = this.dependencias;
    const id = Identificador.desde<'Usuario'>(usuarioId);
    const { otrasCuentas } = await repositorio.pertenenciaEn(id, operador.cuentaId);
    if (otrasCuentas === 0) return true;
    const otras = await otrasCuentasDelUsuario(empresas, usuarioId, operador);
    return !(await ajena.impedimentoParaRecuperar(operador, { usuarioId, otrasCuentas, otras }));
  }
}
