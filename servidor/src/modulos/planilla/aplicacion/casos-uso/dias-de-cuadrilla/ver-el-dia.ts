import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PlanillaQueLaTomo } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type * as dto from '../../dto/dia-guardado.dto.js';
import type { AsistenciaGuardada } from '../../puertos/puertos-de-correccion-de-dias.js';
import type * as filas from '../../puertos/puertos-de-dias.js';
import { enPlanillaPorPersona, leerDia, type DiaLeido } from './dia-por-cambiar.js';
import type { DependenciasDeCorreccion } from './dependencias-de-dias.js';

const personaDe = (
  asistencia: AsistenciaGuardada,
  { nombres, detalle }: DiaLeido,
  enPlanilla: Map<string, PlanillaQueLaTomo>,
): dto.PersonaDelDiaGuardado => {
  const { trabajadorId, situacion, parte, causaDelDiaIncompleto, horas, horasExtra, conSueldo } = asistencia;
  return {
    asistenciaId: asistencia.id,
    sinTrabajoAsignado: asistencia.sinTrabajoAsignado,
    trabajadorId,
    ...nombres.get(trabajadorId)!,
    situacion,
    parte,
    medioDia: situacion === 'presente' && horas === null && Number(parte) < 1,
    horas,
    causaDelDiaIncompleto,
    horasExtra,
    conSueldo,
    parteDeLaJornada: asistencia.parteDeLaJornada,
    enPlanilla: enPlanilla.get(trabajadorId) ?? null,
    revisiones: detalle.revisiones
      .filter((r) => r.trabajadorId === trabajadorId)
      .map(({ id, causa, estado, atencion, horas }) => ({ id, causa, estado, atencion, horas })),
  };
};

const tarjetaDe = (tarjeta: filas.FilaDeTarjeta, { nombres, detalle }: DiaLeido): dto.TarjetaDelDiaGuardado => ({
  formaDeLaborId: tarjeta.formaDeLaborId,
  orden: tarjeta.orden,
  descripcion: tarjeta.descripcion,
  dondeTexto: tarjeta.textoDelLugar,
  ...(tarjeta.lugar ? { lugar: tarjeta.lugar } : {}),
  ...(tarjeta.generalElegido ? { general: true as const } : {}),
  modoDeCantidad: tarjeta.modoDeCantidad,
  totalDelGrupo: tarjeta.totalDelGrupo,
  cadaUnoEnLoSuyo: tarjeta.cadaUnoEnLoSuyo,
  renglones: detalle.renglones
    .filter((r) => r.tarjetaId === tarjeta.id && nombres.has(r.trabajadorId))
    .map(({ trabajadorId, parte, horas, cantidad, precioPendiente, novedadId, forma }) => ({
      persona: trabajadorId,
      parte,
      horas,
      cantidad,
      pendiente: precioPendiente || (forma === 'destajo' && cantidad === null && novedadId === null),
    })),
});

/** El día como se muestra y como queda en la auditoría: personas y labores, sin precios ni importes. */
export function proyectarDia(leido: DiaLeido, enPlanilla: Map<string, PlanillaQueLaTomo>): dto.DiaGuardadoDto {
  const { dia, detalle, nombres, personasQueNoVe } = leido;
  const personas = detalle.asistencias
    .filter(({ trabajadorId }) => nombres.has(trabajadorId))
    .map((asistencia) => personaDe(asistencia, leido, enPlanilla))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return {
    id: dia.id,
    cuadrillaId: dia.cuadrillaId,
    cuadrilla: dia.cuadrilla,
    localidadId: dia.localidadId,
    fecha: dia.fecha,
    version: dia.version,
    estado: dia.estado,
    nadieTrabajo: dia.nadieTrabajo,
    horasDelDiaCorto: dia.horasDelDiaCorto,
    motivoDeAnulacion: dia.motivoDeAnulacion,
    personasQueNoVe,
    personas,
    tarjetas: [...detalle.tarjetas].sort((a, b) => a.orden - b.orden).map((t) => tarjetaDe(t, leido)),
  };
}

export class ObtenerDiaDeCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCorreccion) {}

  /**
   * El día guardado, para abrirlo y corregirlo: quien ya está en una planilla trae su período y de quienes el usuario no ve
   * solo va cuántos son.
   * @throws RecursoNoEncontrado
   */
  ejecutar(operador: Operador, diaId: string): Promise<dto.DiaGuardadoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const leido = await leerDia(this.dependencias, diaId);
      const pagos = await this.dependencias.correccion.pagos(diaId);
      return proyectarDia(leido, enPlanillaPorPersona(leido, pagos));
    });
  }
}
