import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import {
  AplicacionConPlanillaAprobada,
  DemasiadasCondiciones,
  PuestoInactivo,
  TrabajadorInvalido,
} from '../../../dominio/errores-de-trabajador.js';
import { TOPE_DE_CONDICIONES_POR_APLICACION } from '../../../dominio/datos-de-condicion.js';
import type { PuestoDto } from '../../dto/puesto.dto.js';
import type { CondicionDto, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import { agregarCondicion } from '../condiciones/agregar-condicion.js';
import {
  condicionExistente,
  RECURSO_DE_CONDICIONES,
  trabajadorDeLaCondicion,
  type DependenciasDeTrabajadores,
} from '../trabajadores/dependencias-de-trabajadores.js';
import { solicitudDeAplicacion, type QueLlevar } from './solicitud-de-aplicacion.js';

export const RECURSO_DE_PUESTOS_APLICADOS = 'planilla.puestos';

/** Qué se aplica y a cuáles condiciones. */
export interface AplicacionDePuesto {
  puestoId: string;
  vigenteDesde: string;
  condicionIds: string[];
  llevar: QueLlevar;
  /** Con ella, reintentar la misma aplicación devuelve lo ya aplicado. */
  claveDeIdempotencia?: string;
}

/** Lo que quedó: las condiciones nuevas. */
export interface ResultadoDeAplicacion {
  aplicadas: number;
  condicionesNuevas: string[];
}

export class AplicarPuestoACondiciones {
  constructor(
    private readonly dependencias: DependenciasDeTrabajadores & {
      puestos: { obtener(puestoId: string): Promise<PuestoDto> };
      operaciones: RegistroDeOperaciones;
    },
  ) {}

  /**
   * Lleva lo que hoy dice el puesto (salario, tipo de pago y conceptos del puesto; jornada y actividad si se piden) a las
   * condiciones elegidas, desde la fecha dada: en **una** transacción, cada una cierra la vigente y crea la nueva. Los
   * conceptos propios de la persona se conservan. Todo o nada; deja una entrada `corregir` en `planilla.puestos` y la de
   * cada condición nueva en `planilla.condiciones`.
   * Con la misma clave de idempotencia, un reintento devuelve lo ya aplicado.
   * @throws MontosSinPermiso si el usuario no ve montos.
   * @throws DemasiadasCondiciones si son más de 500; TrabajadorInvalido si no hay ninguna o una no usa el puesto.
   * @throws PuestoInactivo si el puesto está inactivo.
   * @throws AplicacionConPlanillaAprobada si la fecha cae en un período con planilla aprobada del grupo.
   * @throws RecursoNoEncontrado si una condición no existe o el usuario no la ve (no se aplica nada).
   */
  ejecutar(
    operador: Operador,
    aplicacion: AplicacionDePuesto,
    vista: VistaDelTrabajador,
  ): Promise<ResultadoDeAplicacion> {
    const ids = idsPedidos(aplicacion, vista);
    const { unidadDeTrabajo, operaciones } = this.dependencias;
    const identidad = {
      empresaId: operador.empresaId,
      usuarioId: operador.usuarioId,
      clave: aplicacion.claveDeIdempotencia,
      operacion: 'aplicar_puesto',
    };
    return unidadDeTrabajo.ejecutar(operador, () =>
      ejecutarUnaVez(operaciones, identidad, () => this.aplicarATodas(operador, { aplicacion, ids, vista })),
    );
  }

  private async aplicarATodas(
    operador: Operador,
    { aplicacion, ids, vista }: { aplicacion: AplicacionDePuesto; ids: string[]; vista: VistaDelTrabajador },
  ): Promise<ResultadoDeAplicacion> {
    const puesto = await this.dependencias.puestos.obtener(aplicacion.puestoId);
    if (!puesto.activo) throw new PuestoInactivo();
    const nuevas: string[] = [];
    for (const id of ids) nuevas.push(await this.aplicarA(operador, { id, puesto, aplicacion, vista }));
    await this.auditarAplicacion(puesto.id, { aplicacion, ids, nuevas });
    return { aplicadas: nuevas.length, condicionesNuevas: nuevas };
  }

  private auditarAplicacion(
    puestoId: string,
    { aplicacion, ids, nuevas }: { aplicacion: AplicacionDePuesto; ids: string[]; nuevas: string[] },
  ): Promise<void> {
    const { vigenteDesde, llevar } = aplicacion;
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PUESTOS_APLICADOS,
      registroId: puestoId,
      accion: 'corregir',
      anterior: { aplicado: { vigenteDesde, llevar, condiciones: ids, nuevas } },
    });
  }

  private async aplicarA(
    operador: Operador,
    pedido: { id: string; puesto: PuestoDto; aplicacion: AplicacionDePuesto; vista: VistaDelTrabajador },
  ): Promise<string> {
    const dependencias = this.dependencias;
    const { actual, trabajador, relacion, tieneNit } = await this.cargarAplicable(pedido.id, pedido.aplicacion);
    const solicitud = solicitudDeAplicacion({ puesto: pedido.puesto, actual, aplicacion: pedido.aplicacion });
    const datos = await dependencias.preparador.preparar(solicitud, {
      ...pedido.vista,
      tieneNit,
      previos: new Set(actual.conceptos.map(({ conceptoId }) => conceptoId)),
    });
    const nueva = await agregarCondicion(dependencias, { operador, trabajador, relacion, datos });
    await dependencias.auditoria.registrar({
      recurso: RECURSO_DE_CONDICIONES,
      registroId: nueva.id.valor,
      accion: 'crear',
      anterior: { antes: actual, despues: await dependencias.consultas.condicion(nueva.id.valor) },
    });
    return nueva.id.valor;
  }

  /** La condición, su trabajador y su relación vigente; revisa que sea aplicable y que el período no esté aprobado. */
  private async cargarAplicable(id: string, aplicacion: AplicacionDePuesto) {
    const dependencias = this.dependencias;
    const condicion = await condicionExistente(dependencias.condiciones, id);
    const actual = await dependencias.consultas.condicion(id);
    exigirAplicable(actual, aplicacion);
    if (await dependencias.uso.periodoAprobadoDelGrupo(actual.grupoDePagoId, aplicacion.vigenteDesde)) {
      throw new AplicacionConPlanillaAprobada(
        'La fecha cae en un período con planilla aprobada: use una complementaria.',
      );
    }
    const trabajador = await trabajadorDeLaCondicion(dependencias, condicion);
    const relacion = await dependencias.relaciones.vigenteDe(trabajador.id.valor);
    if (!relacion) throw new TrabajadorInvalido('La condición es de una relación que ya terminó.');
    const tercero = await dependencias.terceros.obtener(trabajador.instantanea().terceroId);
    return { actual, trabajador, relacion, tieneNit: tercero.tieneNit };
  }
}

/** Sin montos no se aplica; hay de 1 a 500 condiciones distintas. */
function idsPedidos(aplicacion: AplicacionDePuesto, vista: VistaDelTrabajador): string[] {
  if (!vista.verMontos) throw new MontosSinPermiso();
  const ids = [...new Set(aplicacion.condicionIds)];
  if (ids.length === 0) throw new TrabajadorInvalido('Elija al menos una condición.');
  if (ids.length > TOPE_DE_CONDICIONES_POR_APLICACION) {
    throw new DemasiadasCondiciones(`Se aplican hasta ${TOPE_DE_CONDICIONES_POR_APLICACION} condiciones por vez.`);
  }
  return ids;
}

function exigirAplicable(actual: CondicionDto, aplicacion: AplicacionDePuesto): void {
  if (actual.puestoId !== aplicacion.puestoId)
    throw new TrabajadorInvalido('Una condición elegida no usa este puesto.');
  if (actual.vigenteHasta !== null) throw new TrabajadorInvalido('Solo se aplica a condiciones vigentes.');
}
