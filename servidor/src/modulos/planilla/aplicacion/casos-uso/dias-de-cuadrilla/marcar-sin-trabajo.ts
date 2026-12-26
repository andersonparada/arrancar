import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { proporcionDeLaJornada } from '../../../dominio/calculo/jornada-parcial.js';
import { sinMinimoParaElDia } from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { exigirSinTrabajoPosible, precioDelDiaSinTrabajo } from '../../../dominio/dias-de-cuadrilla/sin-trabajo.js';
import type { RespuestaDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import { abrirParaLaOficina, type DiaDeLaOficina } from './cambio-de-la-oficina.js';
import type { DependenciasDeAtencion } from './dependencias-de-dias.js';
import { novedadDelDia } from './novedad-del-dia.js';

function exigirPosible({ leido, condicion, trabajadorId, nombre }: DiaDeLaOficina): void {
  const { asistencias, renglones, revisiones } = leido.detalle;
  const asistencia = asistencias.find((a) => a.trabajadorId === trabajadorId)!;
  exigirSinTrabajoPosible({
    nombre,
    situacion: asistencia.situacion,
    // El sábado de jornada normal es su día entero.
    parte:
      asistencia.causaDelDiaIncompleto === 'horario_normal'
        ? DIA_ENTERO
        : Math.round(Number(asistencia.parte) * DIA_ENTERO),
    tipoDePago: asistencia.conSueldo ? 'sueldo' : condicion.tipoDePago,
    conLabores: renglones.some((r) => r.asistenciaId === asistencia.id),
    enDescanso: revisiones.some((r) => r.asistenciaId === asistencia.id && r.causa === 'descanso_o_asueto'),
    yaMarcado: asistencia.sinTrabajoAsignado,
  });
}

export class MarcarSinTrabajo {
  constructor(private readonly dependencias: DependenciasDeAtencion) {}

  /**
   * «No se le dio trabajo»: quien cobra por tarea y vino sin que le dieran labor cobra el mínimo de ese día (§6.5).
   * @throws RecursoNoEncontrado, DiaNoSePuedeGuardar
   */
  ejecutar(
    operador: Operador,
    { asistenciaId, motivo }: { asistenciaId: string; motivo: string },
  ): Promise<RespuestaDeDia> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const diaId = await this.dependencias.atencion.diaDeLaAsistencia(asistenciaId);
      if (!diaId) throw new RecursoNoEncontrado('La persona de ese día');
      const dia = await abrirParaLaOficina(this.dependencias, operador, { diaId, asistenciaId: () => asistenciaId });
      exigirPosible(dia);
      await this.pagarElMinimo(operador, { dia, asistenciaId });
      await this.dependencias.atencion.marcarSinTrabajo(asistenciaId);
      return dia.cerrar(motivo);
    });
  }

  private async pagarElMinimo(
    operador: Operador,
    { dia, asistenciaId }: { dia: DiaDeLaOficina; asistenciaId: string },
  ): Promise<void> {
    const { condicion, trabajadorId, leido } = dia;
    const { fecha } = leido.dia;
    const datos = { clase: 'dias' as const, conceptoId: await this.conceptoDe(dia), cantidad: DIA_ENTERO };
    const precio = await this.precio(dia);
    const novedad = novedadDelDia(
      { ...datos, precio, parteDelDia: null, parteGarantizada: null, renglon: null },
      {
        asistencia: { id: asistenciaId, trabajadorId },
        documento: asistenciaId,
        fecha,
        empresaId: operador.empresaId,
        ubicacion: condicion,
      },
    );
    await this.dependencias.novedades.agregarVarias([novedad]);
  }

  private async conceptoDe({ condicion }: DiaDeLaOficina): Promise<string> {
    return condicion.conceptoPorDiaId ?? (await this.dependencias.consultas.conceptosDelDia()).jornal;
  }

  private async precio({ condicion, trabajadorId, leido }: DiaDeLaOficina): Promise<string> {
    const { fecha } = leido.dia;
    const lugar = await this.dependencias.atencion.lugarDelMinimo(trabajadorId, fecha);
    const diario = lugar
      ? await this.dependencias.minimos.diario({
          actividad: lugar.actividad,
          departamentos: [lugar.departamento],
          fecha,
        })
      : null;
    if (diario === null) throw sinMinimoParaElDia();
    const proporcion = proporcionDeLaJornada(condicion);
    return precioDelDiaSinTrabajo(aCentavos(diario), proporcion);
  }
}
