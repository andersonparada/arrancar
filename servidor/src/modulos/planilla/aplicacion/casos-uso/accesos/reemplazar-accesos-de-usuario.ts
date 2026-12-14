import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { GrupoDePagoDto } from '../../dto/grupo-de-pago.dto.js';
import type { MiembroDeLaEmpresa } from '../../dto/accesos-a-grupos.dto.js';
import type { DependenciasDeAccesos } from './consultas-de-accesos.js';

interface Cambio {
  accion: 'asignar' | 'quitar';
  miembro: MiembroDeLaEmpresa;
  grupo: GrupoDePagoDto;
  aSiMismo: boolean;
}

interface Plan {
  miembro: MiembroDeLaEmpresa;
  existentes: Map<string, GrupoDePagoDto>;
  actuales: string[];
  deseados: string[];
  aSiMismo: boolean;
}

/** Las diferencias entre lo que tiene el usuario y lo que debe tener: primero lo que se asigna, luego lo que se quita. */
function planificar({ miembro, existentes, actuales, deseados, aSiMismo }: Plan): Cambio[] {
  const cambios = (accion: Cambio['accion'], ids: string[]) =>
    ids.flatMap((id) => {
      const grupo = existentes.get(id);
      return grupo ? [{ accion, miembro, grupo, aSiMismo }] : [];
    });
  return [
    ...cambios(
      'asignar',
      deseados.filter((id) => !actuales.includes(id)),
    ),
    ...cambios(
      'quitar',
      actuales.filter((id) => !deseados.includes(id)),
    ),
  ];
}

export class ReemplazarAccesosDeUsuario {
  constructor(private readonly dependencias: DependenciasDeAccesos) {}

  /**
   * Deja al usuario con exactamente esos grupos: inserta los nuevos, borra los que sobran y audita cada cambio
   * (`asignar` o `quitar`, con `aSiMismo` si el operador se lo hace a sí mismo).
   * @throws RecursoNoEncontrado si el usuario no trabaja en la empresa o algún grupo no existe (no escribe nada).
   */
  ejecutar(operador: Operador, datos: { usuarioId: string; grupoIds: string[] }): Promise<string[]> {
    const { unidadDeTrabajo, asignaciones } = this.dependencias;
    const deseados = [...new Set(datos.grupoIds)];
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const miembro = await asignaciones.miembro(datos.usuarioId);
      if (!miembro) throw new RecursoNoEncontrado('El usuario');
      const existentes = await this.gruposPorId(deseados);
      const actuales = await asignaciones.grupoIdsDelUsuario(datos.usuarioId);
      const aSiMismo = datos.usuarioId === operador.usuarioId;
      await this.aplicar(planificar({ miembro, existentes, actuales, deseados, aSiMismo }));
      return deseados;
    });
  }

  private async gruposPorId(deseados: string[]): Promise<Map<string, GrupoDePagoDto>> {
    const todos = new Map((await this.dependencias.consultas.listar()).map((grupo) => [grupo.id, grupo]));
    if (deseados.some((id) => !todos.has(id))) throw new RecursoNoEncontrado('El grupo de pago');
    return todos;
  }

  private async aplicar(cambios: Cambio[]): Promise<void> {
    const { asignaciones, auditoria } = this.dependencias;
    for (const { accion, miembro, grupo, aSiMismo } of cambios) {
      const asignacion = { usuarioId: miembro.usuarioId, grupoDePagoId: grupo.id };
      await (accion === 'asignar' ? asignaciones.asignar(asignacion) : asignaciones.quitar(asignacion));
      await auditoria.registrar({
        recurso: 'planilla.accesos-a-grupos-de-pago',
        registroId: grupo.id,
        accion,
        anterior: {
          usuarioId: miembro.usuarioId,
          usuario: miembro.usuario,
          grupoDePagoId: grupo.id,
          codigo: grupo.codigo,
          nombre: grupo.nombre,
          aSiMismo,
        },
      });
    }
  }
}
