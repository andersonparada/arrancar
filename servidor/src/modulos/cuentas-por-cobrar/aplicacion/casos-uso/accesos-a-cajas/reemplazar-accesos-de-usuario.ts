import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CajaDto } from '../../dto/caja.dto.js';
import type { MiembroDeLaEmpresa } from '../../dto/accesos-a-cajas.dto.js';
import type { DependenciasDeAccesos } from '../../apoyo/accesos-a-cajas/dependencias-de-accesos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface Cambio {
  accion: 'asignar' | 'quitar';
  miembro: MiembroDeLaEmpresa;
  caja: CajaDto;
  aSiMismo: boolean;
}

interface Plan {
  miembro: MiembroDeLaEmpresa;
  existentes: Map<string, CajaDto>;
  actuales: string[];
  deseadas: string[];
  aSiMismo: boolean;
}

/** Las diferencias entre lo que tiene el usuario y lo que debe tener: primero lo que se asigna, luego lo que se quita. */
function planificar({ miembro, existentes, actuales, deseadas, aSiMismo }: Plan): Cambio[] {
  const cambios = (accion: Cambio['accion'], ids: string[]) =>
    ids.flatMap((id) => {
      const caja = existentes.get(id);
      return caja ? [{ accion, miembro, caja, aSiMismo }] : [];
    });
  return [
    ...cambios(
      'asignar',
      deseadas.filter((id) => !actuales.includes(id)),
    ),
    ...cambios(
      'quitar',
      actuales.filter((id) => !deseadas.includes(id)),
    ),
  ];
}

export class ReemplazarAccesosDeUsuario extends CasoDeUsoConFuncion<
  { usuarioId: string; cajaIds: string[] },
  string[]
> {
  readonly requisito = exento(
    'Los accesos son configuración: la caja directa se asigna y se quita aunque la función caja esté apagada (§24.8-M)',
  );

  constructor(private readonly dependencias: DependenciasDeAccesos) {
    super(dependencias.guardia);
  }

  /**
   * Deja al usuario con exactamente esas cajas: inserta las nuevas, borra las que sobran y audita
   * cada cambio (`asignar` o `quitar`, con `aSiMismo` si el operador se lo hace a sí mismo).
   * @throws RecursoNoEncontrado si el usuario no trabaja en la empresa o alguna caja no existe (no escribe nada).
   */
  protected async correr(operador: Operador, datos: { usuarioId: string; cajaIds: string[] }): Promise<string[]> {
    const { asignaciones } = this.dependencias;
    const deseadas = [...new Set(datos.cajaIds)];
    const miembro = await asignaciones.miembro(datos.usuarioId);
    if (!miembro) throw new RecursoNoEncontrado('El usuario');
    const existentes = await this.cajasPorId(deseadas);
    const actuales = await asignaciones.cajaIdsDelUsuario(datos.usuarioId);
    const aSiMismo = datos.usuarioId === operador.usuarioId;
    await this.aplicar(planificar({ miembro, existentes, actuales, deseadas, aSiMismo }));
    return deseadas;
  }

  private async cajasPorId(deseadas: string[]): Promise<Map<string, CajaDto>> {
    const todas = new Map((await this.dependencias.consultas.listar()).map((caja) => [caja.id, caja]));
    if (deseadas.some((id) => !todas.has(id))) throw new RecursoNoEncontrado('La caja');
    return todas;
  }

  private async aplicar(cambios: Cambio[]): Promise<void> {
    const { asignaciones, auditoria } = this.dependencias;
    for (const { accion, miembro, caja, aSiMismo } of cambios) {
      const asignacion = { usuarioId: miembro.usuarioId, cajaId: caja.id };
      await (accion === 'asignar' ? asignaciones.asignar(asignacion) : asignaciones.quitar(asignacion));
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.accesos-a-cajas',
        registroId: caja.id,
        accion,
        anterior: {
          usuarioId: miembro.usuarioId,
          usuario: miembro.usuario,
          cajaId: caja.id,
          nombre: caja.nombre,
          aSiMismo,
        },
      });
    }
  }
}
