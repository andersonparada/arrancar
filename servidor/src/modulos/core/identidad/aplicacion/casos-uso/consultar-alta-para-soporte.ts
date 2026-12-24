import type { ContextoEmpresa } from '../../../compartido/aplicacion/contexto-empresa.js';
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

interface Candidato {
  usuarioId: string;
  /** En cuántas cuentas más trabaja. */
  otrasCuentas: number;
}

interface CandidatoConCuentas extends Candidato {
  otras: readonly ContextoEmpresa[];
}

/**
 * Lo que soporte necesita para no ofrecer lo que se le va a negar: si el alta de la cuenta terminó y, si terminó, a
 * quién le puede restablecer la contraseña y por qué no a los que solo lo impide otra de sus cuentas (SOP-1d y 1e).
 */
export class ConsultarAltaParaSoporte {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador): Promise<AltaParaSoporteDto> {
    const { unidadDeTrabajo } = this.dependencias;
    const { altaTerminada, candidatos } = await unidadDeTrabajo.ejecutar(operador, () => this.candidatos(operador));
    // Las otras cuentas se traen fuera de la transacción: la consulta usa otra conexión del grupo.
    const conCuentas = await this.conSusCuentas(operador, candidatos);
    const revisados = await unidadDeTrabajo.ejecutar(operador, () => this.revisar(operador, conCuentas));
    return { altaTerminada, ...revisados };
  }

  private async candidatos({ cuentaId }: Operador): Promise<{ altaTerminada: boolean; candidatos: Candidato[] }> {
    const { propietarios, repositorio } = this.dependencias;
    const altaTerminada = await propietarios.estaTerminada(cuentaId);
    const candidatos: Candidato[] = [];
    for (const usuarioId of altaTerminada ? await propietarios.recuperablesPorSoporte(cuentaId) : []) {
      const id = Identificador.desde<'Usuario'>(usuarioId);
      const { otrasCuentas } = await repositorio.pertenenciaEn(id, cuentaId);
      candidatos.push({ usuarioId, otrasCuentas });
    }
    return { altaTerminada, candidatos };
  }

  private async conSusCuentas(operador: Operador, candidatos: Candidato[]): Promise<CandidatoConCuentas[]> {
    const { empresas } = this.dependencias;
    const conCuentas: CandidatoConCuentas[] = [];
    for (const candidato of candidatos) {
      const otras = candidato.otrasCuentas ? await otrasCuentasDelUsuario(empresas, candidato.usuarioId, operador) : [];
      conCuentas.push({ ...candidato, otras });
    }
    return conCuentas;
  }

  /** La regla de la cuenta activa no basta para quien además trabaja en otras. */
  private async revisar(operador: Operador, candidatos: CandidatoConCuentas[]) {
    const recuperables: string[] = [];
    const impedidos: AltaParaSoporteDto['impedidos'] = [];
    for (const candidato of candidatos) {
      const impedimento = candidato.otrasCuentas
        ? await this.dependencias.ajena.impedimentoParaRecuperar(operador, candidato)
        : null;
      if (impedimento) impedidos.push({ usuarioId: candidato.usuarioId, motivo: impedimento.message });
      else recuperables.push(candidato.usuarioId);
    }
    return { recuperables, impedidos };
  }
}
