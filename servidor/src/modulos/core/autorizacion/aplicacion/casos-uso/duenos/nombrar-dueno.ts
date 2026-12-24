import type { Operador } from '../../../../compartido/aplicacion/operador.js';
import { UsuarioNoPuedeSerDueno, YaEsDueno } from '../../../dominio/errores-de-duenos.js';
import { RECURSO_DE_DUENOS, type DependenciasDeDuenos } from './dependencias-de-duenos.js';
import { operadorEnLaEmpresa, type EmpresaAdministrada } from './empresa-administrada.js';

export interface Nombramiento extends EmpresaAdministrada {
  usuarioId: string;
  motivo: string;
}

/** Soporte nombra un dueño de la empresa, diciendo quién lo pidió y con qué se comprobó. */
export class NombrarDueno {
  constructor(private readonly dependencias: DependenciasDeDuenos) {}

  /**
   * @throws YaEsDueno si ya lo es.
   * @throws UsuarioNoPuedeSerDueno si no trabaja en la empresa o es de soporte.
   */
  async ejecutar(soporte: Operador, { usuarioId, motivo, ...empresa }: Nombramiento): Promise<{ id: string }> {
    const { unidadDeTrabajo, repositorio, empresas, auditoria } = this.dependencias;
    const operador = await operadorEnLaEmpresa(empresas, soporte, empresa);
    const { empresaId } = empresa;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if ((await repositorio.vigentes(empresaId)).some((uno) => uno.usuarioId === usuarioId)) throw new YaEsDueno();
      const candidatos = await repositorio.candidatos(empresaId);
      if (!candidatos.some(({ id }) => id === usuarioId)) throw new UsuarioNoPuedeSerDueno();
      const id = await repositorio.agregar({ empresaId, usuarioId, motivo, designadoPor: operador.usuarioId });
      await auditoria.registrar({
        recurso: RECURSO_DE_DUENOS,
        registroId: id,
        accion: 'crear',
        anterior: { empresaId, usuarioId, motivo },
        motivo,
      });
      return { id };
    });
  }
}
