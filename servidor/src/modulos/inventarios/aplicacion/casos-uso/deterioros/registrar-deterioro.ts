import { randomUUID } from 'node:crypto';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavosEnteros, aDiezmilesimas, aMillonesimas, deCentavosEnteros } from '../../../dominio/decimales.js';
import {
  estimacionTras,
  exigirEstimacionValida,
  proponerDeterioro,
  type PropuestaDeDeterioro,
} from '../../../dominio/deterioro.js';
import { DeterioroRegistrado, DeterioroRevertido } from '../../../dominio/eventos.js';
import { DocumentoInvalido, ElementoInactivo } from '../../../dominio/errores-de-kardex.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import { CantidadEvaluadaDistintaDeLaExistencia } from '../../../dominio/errores-de-deterioro.js';
import type { DeterioroDto, SolicitudDeDeterioro } from '../../dto/deterioro.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { DeterioroGuardado } from '../../puertos/repositorio-de-deterioros.js';
import {
  CORRELATIVO_DE_DETERIOROS,
  exigirFechaDeDeterioro,
  exigirSinVigentesPosteriores,
  exigirVisionCompleta,
  type DependenciasDeDeterioros,
} from './dependencias-de-deterioros.js';

const MAXIMO_DEL_MOTIVO = 500;

interface DatosValidados {
  cantidad: bigint;
  vnr: bigint;
  motivo: string;
  montoPedido: bigint | null;
}

/** Los datos de la solicitud que se revisan sin tocar la base. */
function validar(solicitud: SolicitudDeDeterioro): DatosValidados {
  const cantidad = aDiezmilesimas(solicitud.cantidadEvaluada);
  const vnr = aMillonesimas(solicitud.valorNetoRealizableUnitario);
  const montoPedido = solicitud.monto === null ? null : aCentavosEnteros(solicitud.monto);
  if (cantidad < 0n) throw new DocumentoInvalido('La cantidad evaluada no puede ser negativa.');
  if (vnr < 0n) throw new DocumentoInvalido('El valor neto realizable no puede ser negativo.');
  if (montoPedido !== null && montoPedido <= 0n) throw new DocumentoInvalido('El monto debe ser mayor que cero.');
  if (montoPedido !== null && !solicitud.clase) throw new DocumentoInvalido('Indique si es deterioro o reversión.');
  return { cantidad, vnr, montoPedido, motivo: textoObligatorio(solicitud.motivo, 'Motivo', MAXIMO_DEL_MOTIVO) };
}

function nuevoDeterioro(origen: {
  numero: number;
  solicitud: SolicitudDeDeterioro;
  datos: DatosValidados;
  propuesta: PropuestaDeDeterioro;
}): DeterioroGuardado {
  const { numero, solicitud, datos, propuesta } = origen;
  return {
    id: randomUUID(),
    numero,
    fecha: solicitud.fecha,
    articuloId: solicitud.articuloId,
    clase: propuesta.clase,
    montoCentavos: propuesta.montoCentavos,
    cantidadEvaluada: datos.cantidad,
    vnrUnitario: datos.vnr,
    motivo: datos.motivo,
    estado: 'vigente',
  };
}

export class RegistrarDeterioro {
  constructor(private readonly dependencias: DependenciasDeDeterioros) {}

  /**
   * Registra al cierre de un mes la estimación de deterioro de un artículo a su valor neto realizable (o su reversión,
   * §6.12). Sin monto, lo propone el cálculo: `max(0, valor del kardex − cantidad × VNR) − estimación vigente`. No mueve
   * el kardex ni el costo fiscal. La cantidad evaluada es toda la existencia de la empresa a la fecha (puede ser cero, para revertir lo estimado de un artículo ya sin existencia). Un artículo inactivo solo admite reversiones. Publica `deterioro_registrado` o `deterioro_revertido` con la marca «no deducible».
   * @throws DeterioroSinVisionCompleta si no ve todas las bodegas y los costos.
   * @throws RecursoNoEncontrado si el artículo no existe.
   * @throws CantidadEvaluadaDistintaDeLaExistencia, DeterioroPosteriorVigente.
   * @throws ElementoInactivo, DocumentoInvalido, FechaAnteriorAlInicio, MesCerrado.
   * @throws DeterioroMayorQueElValor, ReversionMayorQueLaEstimacion si la estimación saldría de sus límites.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeDeterioro, vista: VistaDelKardex): Promise<DeterioroDto> {
    exigirVisionCompleta(vista);
    const datos = validar(solicitud);
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirFechaDeDeterioro(this.dependencias, operador, solicitud.fecha);
      const guardado = await this.registrar(solicitud, datos);
      const dto = await this.dependencias.consultas.obtener(guardado.id);
      const estimacion = await this.dependencias.deterioros.estimacionVigente(guardado.articuloId, guardado.fecha);
      const articulo = await this.dependencias.deterioros.articulo(guardado.articuloId);
      await publicadorEventos.publicar([eventoDe(operador.empresaId, guardado, articulo!.tipoDeInventario)]);
      return { ...dto, estimacionVigente: deCentavosEnteros(estimacion) };
    });
  }

  private async registrar(solicitud: SolicitudDeDeterioro, datos: DatosValidados): Promise<DeterioroGuardado> {
    const { deterioros, correlativos } = this.dependencias;
    const articulo = await deterioros.articulo(solicitud.articuloId);
    if (!articulo) throw new RecursoNoEncontrado('El artículo');
    await deterioros.bloquearElArticulo(articulo.id);
    const saldo = await deterioros.saldoDelKardexAl(articulo.id, solicitud.fecha);
    if (datos.cantidad !== saldo.cantidad) throw new CantidadEvaluadaDistintaDeLaExistencia();
    await exigirSinVigentesPosteriores(this.dependencias, articulo.id, solicitud.fecha);
    const valor = saldo.valorCentavos;
    const estimacion = await deterioros.estimacionVigente(articulo.id, solicitud.fecha);
    const { clase, montoCentavos } = this.decidir(solicitud, datos, { valor, estimacion });
    if (!articulo.activo && clase !== 'reversion') throw new ElementoInactivo(`El artículo ${articulo.nombre}`);
    exigirEstimacionValida({
      resultante: estimacionTras(clase, montoCentavos, estimacion),
      valorDelKardexCentavos: valor,
      estimacionVigenteCentavos: estimacion,
    });
    const { numero } = await correlativos.siguiente(CORRELATIVO_DE_DETERIOROS, solicitud.fecha);
    const guardado = nuevoDeterioro({ numero, solicitud, datos, propuesta: { clase, montoCentavos } });
    await deterioros.agregar(guardado);
    return guardado;
  }

  /** El monto y la clase pedidos, o los que propone el cálculo; si se piden y contradicen la propuesta, no se aceptan. */
  private decidir(
    solicitud: SolicitudDeDeterioro,
    datos: DatosValidados,
    base: { valor: bigint; estimacion: bigint },
  ): PropuestaDeDeterioro {
    if (datos.montoPedido !== null) return { clase: solicitud.clase!, montoCentavos: datos.montoPedido };
    const propuesta = proponerDeterioro({
      valorDelKardexCentavos: base.valor,
      estimacionVigenteCentavos: base.estimacion,
      cantidadEvaluada: datos.cantidad,
      vnrUnitarioEnMillonesimas: datos.vnr,
    });
    if (solicitud.clase && solicitud.clase !== propuesta.clase) {
      throw new DocumentoInvalido(
        `Con esos datos corresponde una ${propuesta.clase === 'reversion' ? 'reversión' : 'estimación de deterioro'}.`,
      );
    }
    return propuesta;
  }
}

function eventoDe(empresaId: string, deterioro: DeterioroGuardado, tipoDeInventario: string) {
  const datos = {
    empresaId,
    deterioroId: deterioro.id,
    numero: deterioro.numero,
    fecha: deterioro.fecha,
    articuloId: deterioro.articuloId,
    montoCentavos: Number(deterioro.montoCentavos),
    noDeducible: true as const,
    tipoDeInventario,
  };
  return deterioro.clase === 'deterioro' ? new DeterioroRegistrado(datos) : new DeterioroRevertido(datos);
}
