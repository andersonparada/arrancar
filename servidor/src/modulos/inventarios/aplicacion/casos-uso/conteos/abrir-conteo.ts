import { randomUUID } from 'node:crypto';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { participantesValidos } from '../../../dominio/conteo.js';
import { ConteoConMovimientosPosteriores, ConteoEnCursoEnLaBodega } from '../../../dominio/errores-de-conteo.js';
import { ConteoConPerdidasPorAprobar } from '../../../dominio/errores-de-perdida.js';
import {
  DocumentoInvalido,
  ElementoInactivo,
  FechaAnteriorAlInicio,
  MesCerrado,
} from '../../../dominio/errores-de-kardex.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import type { ConteoDto, SolicitudDeConteo } from '../../dto/conteo.dto.js';
import type {
  ConteoGuardado,
  ExistenciaDeLaBodega,
  LineaDeConteoGuardada,
} from '../../puertos/repositorio-de-conteos.js';
import { CORRELATIVO_DE_CONTEOS, type DependenciasDeConteos } from './dependencias-de-conteos.js';

export class AbrirConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Abre el inventario físico de una bodega (o de una categoría de ella, §6.10): copia sus existencias como la
   * existencia teórica, con la hora en que se congelan. Con `inventarios.conteos.bloquear_bodega` la bodega no admite
   * movimientos mientras dure. No mueve el inventario.
   * @throws RecursoNoEncontrado si la bodega o la categoría no existen, o la bodega no es de las que el usuario ve.
   * @throws ElementoInactivo, DocumentoInvalido (fecha futura), FechaAnteriorAlInicio, MesCerrado.
   * @throws ConteoConMovimientosPosteriores si pide una fecha pasada y la bodega se movió después.
   * @throws ConteoEnCursoEnLaBodega si la bodega ya tiene un conteo en curso.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeConteo): Promise<ConteoDto> {
    const { unidadDeTrabajo, consultasDeConteos } = this.dependencias;
    const participantes = participantesValidos(solicitud.participantes);
    const observaciones = textoOpcional(solicitud.observaciones, 'Observaciones', 500);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fecha = await this.revisarBodegaYFecha(operador, solicitud);
      const conteo = await this.abrir(operador, { ...solicitud, fecha, participantes, observaciones });
      return consultasDeConteos.obtener(conteo.id);
    });
  }

  private async revisarBodegaYFecha(operador: Operador, solicitud: SolicitudDeConteo): Promise<string> {
    const { catalogos, conteos } = this.dependencias;
    const bodega = await catalogos.bodega(solicitud.bodegaId);
    if (!bodega) throw new RecursoNoEncontrado('La bodega');
    if (!bodega.activo) throw new ElementoInactivo(`La bodega ${bodega.nombre}`);
    if (solicitud.categoriaId && !(await conteos.existeLaCategoria(solicitud.categoriaId))) {
      throw new RecursoNoEncontrado('La categoría');
    }
    return this.revisarFecha(operador, { fecha: solicitud.fecha, bodegaId: solicitud.bodegaId });
  }

  /** La fecha del conteo (y la de su ajuste) no es futura, ni anterior al inicio, y cae en un mes abierto sin movimientos después. */
  private async revisarFecha(operador: Operador, pedida: { fecha: string | null; bodegaId: string }): Promise<string> {
    const { reloj, cargaInicial, cierres, conteos } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const fecha = pedida.fecha ?? hoy;
    if (fecha > hoy) throw new DocumentoInvalido('La fecha no puede ser futura.');
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    if (fechaDeInicio && fecha < fechaDeInicio) throw new FechaAnteriorAlInicio(fechaDeInicio);
    if (await cierres.estaCerrado(periodoDe(fecha))) throw new MesCerrado(periodoDe(fecha));
    if (fecha < hoy && (await conteos.hayMovimientosDespuesDe(pedida.bodegaId, fecha))) {
      throw new ConteoConMovimientosPosteriores(fecha);
    }
    return fecha;
  }

  private async abrir(operador: Operador, datos: SolicitudDeConteo & { fecha: string }): Promise<ConteoGuardado> {
    const { conteos, correlativos } = this.dependencias;
    await conteos.bloquearLaBodega(datos.bodegaId);
    if (await conteos.hayConteoEnCurso(datos.bodegaId)) throw new ConteoEnCursoEnLaBodega();
    if (await conteos.hayPerdidasPorAprobar(datos.bodegaId)) throw new ConteoConPerdidasPorAprobar();
    const existencias = await conteos.existenciasDeLaBodega(datos.bodegaId, datos.categoriaId);
    const { numero } = await correlativos.siguiente(CORRELATIVO_DE_CONTEOS, datos.fecha);
    const conteo = await this.nuevoConteo(operador, { ...datos, numero });
    await conteos.agregar(conteo, existencias.map(lineaCongelada));
    return conteo;
  }

  private async nuevoConteo(operador: Operador, datos: SolicitudDeConteo & { fecha: string; numero: number }) {
    const { politicaDeConteos } = this.dependencias;
    const { numero, bodegaId, categoriaId, fecha, participantes, observaciones } = datos;
    return {
      id: randomUUID(),
      numero,
      bodegaId,
      categoriaId,
      congeladoEn: new Date(),
      fecha,
      bloqueaLaBodega: await politicaDeConteos.bloquearLaBodega(operador),
      estado: 'en_curso',
      participantes,
      observaciones,
      creadoPor: operador.usuarioId,
    } satisfies ConteoGuardado;
  }
}

/** La existencia de la bodega al abrir se copia como la teórica de cada línea: aún nadie cuenta nada. */
const lineaCongelada = (existencia: ExistenciaDeLaBodega): LineaDeConteoGuardada => ({
  articuloId: existencia.articuloId,
  loteId: existencia.loteId,
  existenciaTeorica: existencia.cantidad,
  existenciaAlCerrar: null,
  contado: null,
  leidoPorCodigo: false,
  observacion: null,
});
