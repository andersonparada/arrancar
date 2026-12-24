import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  FormacionConMovimientosPosteriores,
  FormacionSinCosto,
  PlantacionFueraDeEstado,
} from '../../../dominio/errores-de-cierres.js';
import { CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import { PlantacionEnProduccion } from '../../../dominio/eventos-de-cierres.js';
import type {
  AvisoDeProduccion,
  PlantacionDto,
  ResultadoDeInicioDeProduccionDto,
  SolicitudDeInicioDeProduccion,
} from '../../dto/plantacion.dto.js';
import { exigirManoDeObraCompleta } from '../mano-de-obra/exigir-mano-de-obra-completa.js';
import { plantacionExistente } from './dependencias-de-plantaciones.js';
import {
  baseDeEventoDeProduccion,
  cicloDeFormacionDe,
  fechaDelPaso,
  filaDeTraslado,
  type DependenciasDeProduccion,
} from './dependencias-de-produccion.js';

/** Meses enteros entre dos fechas `aaaa-mm-dd`. */
function mesesEntre(desde: string, hasta: string): number {
  const anios = Number(hasta.slice(0, 4)) - Number(desde.slice(0, 4));
  const meses = anios * 12 + Number(hasta.slice(5, 7)) - Number(desde.slice(5, 7));
  return hasta.slice(8, 10) < desde.slice(8, 10) ? meses - 1 : meses;
}

/** Avisa si los meses de formación de la plantación se apartan más de una cuarta parte (mínimo 3 meses) de los del cultivo. */
function avisoDeMeses(entrada: { siembra: string; fecha: string; esperados: number | null }): AvisoDeProduccion[] {
  const { siembra, fecha, esperados } = entrada;
  if (esperados === null) return [];
  const reales = mesesEntre(siembra, fecha);
  if (Math.abs(reales - esperados) <= Math.max(3, Math.ceil(esperados / 4))) return [];
  return [
    {
      codigo: 'meses_de_formacion_distintos',
      mensaje: `La plantación lleva ${reales} meses de formación y el cultivo suele llevar ${esperados}: la fecha es una política contable, confírmela con su contador.`,
    },
  ];
}

type Entrada = { plantacionId: string; solicitud: SolicitudDeInicioDeProduccion };

export class IniciarProduccion {
  constructor(private readonly dependencias: DependenciasDeProduccion) {}

  /**
   * La formación terminó (§3.7): cierra el ciclo de formación, entrega su costo acumulado a Activos fijos (que desde ahí
   * deprecia la plantación) y la pasa a producción. El auxiliar recibe `traslado_a_activo` por el saldo. Todo en la misma
   * transacción; deja la auditoría con la plantación como estaba y avisa si los meses de formación se apartan del cultivo.
   * @throws RecursoNoEncontrado si la plantación no existe o el operador no la ve.
   * @throws PlantacionFueraDeEstado si ya no está en formación.
   * @throws CicloNoAbierto si el ciclo de formación está anulado.
   * @throws FormacionConMovimientosPosteriores si hay labores, aplicaciones, cargos, asignaciones o cosechas de la formación posteriores a la fecha.
   * @throws FaltaLaManoDeObra si la formación tiene labores de Planilla sin pagar: su costo no llegaría al activo.
   * @throws FormacionSinCosto si la formación no tiene saldo que capitalizar.
   * @throws FechaDeCierreCerrada, CicloInvalido según la fecha; y lo que responda Activos fijos.
   */
  ejecutar(operador: Operador, entrada: Entrada): Promise<ResultadoDeInicioDeProduccionDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.iniciar(operador, entrada));
  }

  private async iniciar(operador: Operador, entrada: Entrada): Promise<ResultadoDeInicioDeProduccionDto> {
    const { plantaciones, consultasDePlantaciones, auditoria, activos } = this.dependencias;
    const { plantacionId } = entrada;
    const plantacion = await plantacionExistente(plantaciones, plantacionId);
    const anterior = await consultasDePlantaciones.obtener(plantacionId);
    const { ciclo, fecha, saldo } = await this.comprobar(operador, { anterior, fecha: entrada.solicitud.fecha });
    const descripcion = `Plantación ${anterior.codigo}: ${anterior.cultivoNombre}`;
    const { activoId, claseDeActivoId } = await activos.recibir(operador, {
      ...{ plantacionId, descripcion, fecha },
      ...{ localidadId: anterior.localidadId, costoCentavos: saldo },
    });
    await this.trasladar(ciclo, { activoId, fecha, saldo });
    plantacion.iniciarProduccion({ fecha, activoFijoId: activoId });
    await plantaciones.guardar(plantacion);
    const accion = { recurso: 'cultivos.plantaciones', registroId: plantacionId, accion: 'cerrar' } as const;
    await auditoria.registrar({ ...accion, anterior });
    await this.anunciar(ciclo, { plantacionId, activoId, claseDeActivoId, fecha, saldo });
    const avisos = await this.avisos(anterior, fecha);
    return { plantacion: await consultasDePlantaciones.obtener(plantacionId), avisos };
  }

  /** Que siga en formación, con su ciclo abierto, completo y con saldo que capitalizar, y la fecha del paso. */
  private async comprobar(operador: Operador, entrada: { anterior: PlantacionDto; fecha: string | undefined }) {
    const { anterior } = entrada;
    if (anterior.estado !== 'en_formacion') throw new PlantacionFueraDeEstado('La plantación no está en formación.');
    const ciclo = await cicloDeFormacionDe(this.dependencias.ciclos, anterior);
    if (!ciclo.estaAbierto()) throw new CicloNoAbierto();
    const fecha = await fechaDelPaso(this.dependencias, operador, entrada.fecha);
    const { costos } = this.dependencias;
    const posteriores = await costos.movimientosDespuesDe(ciclo.id.valor, fecha);
    if (posteriores.length > 0) throw new FormacionConMovimientosPosteriores({ fecha, movimientos: posteriores });
    const formacion = { cicloId: ciclo.id.valor, de: 'plantación' } as const;
    await exigirManoDeObraCompleta(this.dependencias.manoDeObra, operador, formacion);
    const saldo = (await costos.totales(ciclo.id.valor)).saldoCentavos;
    if (saldo <= 0) throw new FormacionSinCosto();
    return { ciclo, fecha, saldo };
  }

  private async trasladar(ciclo: Ciclo, entrada: { activoId: string; fecha: string; saldo: number }): Promise<void> {
    const { activoId, fecha, saldo } = entrada;
    await this.dependencias.auxiliar.agregar(
      filaDeTraslado(ciclo, { activoId, fecha, montoCentavos: -saldo, esReversa: false }),
    );
    ciclo.cerrar(fecha);
    await this.dependencias.ciclos.guardar(ciclo);
  }

  private async anunciar(
    ciclo: Ciclo,
    entrada: { plantacionId: string; activoId: string; claseDeActivoId: string; fecha: string; saldo: number },
  ): Promise<void> {
    const { plantacionId, activoId, claseDeActivoId, fecha, saldo } = entrada;
    await this.dependencias.publicadorDeEventos.publicar([
      new PlantacionEnProduccion({
        ...baseDeEventoDeProduccion(ciclo, fecha),
        ...{ plantacionId, claseDeActivoId, montoCentavos: saldo },
        activoFijoId: activoId,
      }),
    ]);
  }

  private async avisos(plantacion: PlantacionDto, fecha: string): Promise<AvisoDeProduccion[]> {
    const esperados = await this.dependencias.costos.mesesDeFormacionDelCultivo(plantacion.cultivoId);
    return avisoDeMeses({ siembra: plantacion.fechaDeSiembra, fecha, esperados });
  }
}
