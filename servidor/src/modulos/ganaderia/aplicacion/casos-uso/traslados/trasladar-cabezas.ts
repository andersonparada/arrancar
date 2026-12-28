import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { TrasladoInvalido } from '../../../dominio/errores-de-traslados.js';
import { AnimalesTrasladados } from '../../../dominio/eventos.js';
import { Traslado } from '../../../dominio/traslado.js';
import type { ResultadoDeTraslado, SolicitudDeTraslado } from '../../dto/traslado.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import { CORRELATIVO_DE_TRASLADOS, type DependenciasDeTraslados } from './dependencias-de-traslados.js';
import { auditarInstalacionQueSeDeja } from './instalacion-que-se-deja.js';
import { movimientosDelTraslado } from './movimientos-del-traslado.js';
import { prepararTrasladoDeCabezas, type CabezasPorTrasladar } from './preparar-traslado-de-cabezas.js';
import { trasladoYaRegistrado } from './reintento-de-traslado.js';

type SolicitudConClave = SolicitudDeTraslado & { loteId: string; claveDeCaptura: string };

/** @throws TrasladoInvalido si faltan datos propios de las cabezas o sobran los de los animales. */
function exigirSolicitudDeCabezas(solicitud: SolicitudDeTraslado): SolicitudConClave {
  const { loteId, claveDeCaptura, parcelaDeDestinoId, lineas, loteDeDestinoId } = solicitud;
  if (loteId === null || !claveDeCaptura)
    throw new TrasladoInvalido('Falta la clave de la captura: vuelva a abrir la pantalla.');
  if (parcelaDeDestinoId !== null) throw new TrasladoInvalido('Un lote por cabezas no lleva potrero.');
  if ((lineas === undefined) !== (loteDeDestinoId === undefined) || loteDeDestinoId === loteId)
    throw new TrasladoInvalido('Para trasladar una parte, diga las cabezas y el lote de la otra finca que las recibe.');
  return { ...solicitud, loteId, claveDeCaptura };
}

/**
 * Traslada a otra finca un lote por cabezas, completo o en parte (a un lote de allá). Corre dentro de la unidad de
 * trabajo de `Trasladar`.
 */
export class TrasladarCabezas {
  constructor(private readonly dependencias: DependenciasDeTraslados) {}

  async ejecutar(operador: Operador, pedida: SolicitudDeTraslado): Promise<ResultadoDeTraslado> {
    const solicitud = exigirSolicitudDeCabezas(pedida);
    const { libro, lotes, consultas } = this.dependencias;
    const { loteId, loteDeDestinoId = loteId } = solicitud;
    await libro.bloquear([...new Set([loteId, loteDeDestinoId])]);
    const previo = await trasladoYaRegistrado(this.dependencias, operador, solicitud);
    if (previo) return this.resultado(await consultas.ficha(previo));
    const origen = await loteExistente(lotes, loteId);
    const destino = await loteExistente(lotes, loteDeDestinoId);
    destino.exigirPorCabezas();
    const cabezas = await prepararTrasladoDeCabezas(this.dependencias, operador, { solicitud, origen, destino });
    const traslado = await this.registrar(operador, solicitud, cabezas);
    return this.resultado(await consultas.ficha(traslado.id.valor));
  }

  /** Primero el libro (con el lote todavía en el origen) y después el lote, si viaja completo. */
  private async registrar(
    operador: Operador,
    solicitud: SolicitudConClave,
    cabezas: CabezasPorTrasladar,
  ): Promise<Traslado> {
    const { correlativos, repositorio, libro, lotes } = this.dependencias;
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_TRASLADOS, solicitud.fecha);
    const { lineas: _lineas, loteDeDestinoId: _destino, claveDeCaptura, animalIds: _ids, ...datos } = solicitud;
    const traslado = Traslado.registrar(Identificador.desde(operador.empresaId), {
      ...datos,
      localidadDeOrigenId: cabezas.origen.instantanea().localidadId,
      cabezas: cabezas.lineas.reduce((total, linea) => total + linea.cabezas, 0),
      numero,
      anioDeNumero: anio,
    });
    await repositorio.agregar(traslado);
    await libro.agregar(movimientosDelTraslado(traslado, cabezas, claveDeCaptura));
    if (cabezas.origen.id.valor === cabezas.destino.id.valor) {
      await auditarInstalacionQueSeDeja(this.dependencias, traslado, cabezas.origen);
      cabezas.origen.cambiarDeFinca(solicitud.localidadDeDestinoId);
      await lotes.guardar(cabezas.origen);
    }
    await this.publicar(operador, traslado, cabezas);
    return traslado;
  }

  private publicar(operador: Operador, traslado: Traslado, { origen, lineas }: CabezasPorTrasladar): Promise<void> {
    const { id, fecha, localidadDeOrigenId, localidadDeDestinoId } = traslado.instantanea();
    const { especie } = origen.instantanea();
    const evento = new AnimalesTrasladados({
      empresaId: operador.empresaId,
      localidadId: localidadDeDestinoId,
      fecha,
      trasladoId: id.valor,
      origen: { localidadId: localidadDeOrigenId },
      destino: { localidadId: localidadDeDestinoId },
      animales: lineas.map(({ categoria, cabezas }) => ({ loteId: origen.id.valor, especie, cabezas, categoria })),
    });
    return this.dependencias.publicadorDeEventos.publicar([evento]);
  }

  private resultado(traslado: ResultadoDeTraslado['traslado']): ResultadoDeTraslado {
    const sinGuia = traslado.guiaDeMovilizacion === null;
    const mensaje = 'El traslado sale de la finca sin guía de movilización: regístrela cuando la tenga.';
    return { traslado, avisos: sinGuia ? [{ codigo: 'guia_de_movilizacion_faltante', mensaje }] : [] };
  }
}
