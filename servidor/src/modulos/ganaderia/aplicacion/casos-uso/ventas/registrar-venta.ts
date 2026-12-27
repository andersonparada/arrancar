import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AnimalesDeVariasFincas } from '../../../dominio/errores-de-traslados.js';
import { VentaDeGanadoRegistrada } from '../../../dominio/eventos-de-salidas.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { Venta } from '../../../dominio/venta.js';
import { VentaInvalida } from '../../../dominio/errores-de-salidas.js';
import { exigirUnaSolaForma } from '../../../dominio/reglas-de-compras-y-ventas.js';
import type { AvisoDeSalida } from '../../dto/compra.dto.js';
import type { ResultadoDeVenta, SolicitudDeVenta } from '../../dto/venta.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { fincaDeLosLotes, sacarCabezas, ventaYaRegistrada } from './cabezas-de-la-venta.js';
import { CORRELATIVO_DE_VENTAS, type DependenciasDeVentas } from './dependencias-de-ventas.js';
import { publicarVenta } from './eventos-de-ventas.js';
import { fichaDeVentaParaElOperador } from './fichas-de-ventas.js';

const AVISO_SIN_DOCUMENTO: AvisoDeSalida = {
  codigo: 'venta_sin_documento',
  mensaje:
    'La ley exige el documento de venta al entregar el ganado: ligue la factura o la venta de control cuando la tenga.',
};

export class RegistrarVenta {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /**
   * Registra la venta de ganado y una baja por venta por cada animal (o por cada línea de cabezas de un lote): los saca
   * del hato a esa fecha. Revisa el retiro de
   * carne de cada uno (con `forzarRetiro` y el permiso `ganaderia.retiros.forzar` se acepta, con auditoría). La venta
   * queda sin documento hasta que se ligue (aviso desde el día siguiente). Los avisos no bloquean. Con cabezas exige
   * `claveDeCaptura`: repetirla devuelve la venta ya guardada.
   * @throws PeriodoCerradoEnGanaderia si la fecha cae dentro del cierre de Ganadería.
   * @throws FechaFutura si la fecha es posterior a hoy.
   * @throws RecursoNoEncontrado si algún animal o el comprador no existen o no se ven.
   * @throws AnimalesDeVariasFincas si los animales están en varias fincas.
   * @throws VentaInvalida si el peso, el precio, la guía o el comprador no cumplen las reglas.
   * @throws AnimalDadoDeBaja, AnimalEnRetiro, MotivoMuyCorto o AccesoDenegado si un animal no puede salir así.
   * @throws ClaveDeCapturaReutilizada si la clave ya guardó otra cosa.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeVenta): Promise<ResultadoDeVenta> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const previa = await ventaYaRegistrada(this.dependencias, operador, solicitud);
      const { ventaId, avisos } = previa ? { ventaId: previa, avisos: [] } : await this.registrar(operador, solicitud);
      const ficha = await fichaDeVentaParaElOperador(this.dependencias, operador, ventaId);
      return { venta: ficha, avisos: [AVISO_SIN_DOCUMENTO, ...avisos, ...avisosDeLaGuia(solicitud)] };
    });
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeVenta) {
    const { reloj, cierre } = this.dependencias;
    exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de la venta');
    await cierre.exigirAbierto(solicitud.fecha);
    const venta = await this.crear(operador, solicitud);
    const avisos = [
      ...(await this.sacarAnimales(operador, { venta, solicitud })),
      ...(await sacarCabezas(this.dependencias, operador, { venta, solicitud })),
    ];
    await publicarVenta(this.dependencias, operador, { venta, evento: VentaDeGanadoRegistrada });
    return { ventaId: venta.id.valor, avisos };
  }

  /** La venta sale de la finca de los animales; el comprador se lee de Terceros (el nombre sale de su registro). */
  private async crear(operador: Operador, solicitud: SolicitudDeVenta): Promise<Venta> {
    const { repositorio, correlativos, terceros } = this.dependencias;
    const lineas = solicitud.lineasDeLote ?? [];
    exigirUnaSolaForma({ animales: solicitud.animalIds.length, lineas: lineas.length }, VentaInvalida);
    const localidadId = lineas.length
      ? await fincaDeLosLotes(this.dependencias, lineas)
      : await this.fincaDeLosAnimales(solicitud.animalIds);
    const cliente = solicitud.clienteId ? await terceros.nombreDe(solicitud.clienteId) : (solicitud.cliente ?? '');
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_VENTAS, solicitud.fecha);
    const { animalIds, forzarRetiro, lineasDeLote: _lineas, claveDeCaptura: _clave, ...datos } = solicitud;
    const venta = Venta.registrar(Identificador.desde(operador.empresaId), {
      ...datos,
      cliente,
      localidadId,
      cabezas: lineas.reduce((total, linea) => total + linea.cabezas, animalIds.length),
      numero,
      anioDeNumero: anio,
    });
    await repositorio.agregar(venta);
    return venta;
  }

  /** Todos los animales deben verse y estar en una sola finca. */
  private async fincaDeLosAnimales(animalIds: string[]): Promise<string> {
    const fincas = new Set<string>();
    for (const animalId of new Set(animalIds)) {
      const animal = await animalExistente(this.dependencias.animales, animalId);
      fincas.add(animal.instantanea().localidadId);
    }
    const [finca] = [...fincas];
    if (fincas.size !== 1 || finca === undefined || new Set(animalIds).size !== animalIds.length)
      throw new AnimalesDeVariasFincas('Los animales de una venta salen de una misma finca y no se repiten.');
    return finca;
  }

  private async sacarAnimales(
    operador: Operador,
    { venta, solicitud }: { venta: Venta; solicitud: SolicitudDeVenta },
  ): Promise<AvisoDeSalida[]> {
    const ventaId = venta.id.valor;
    const avisos: AvisoDeSalida[] = [];
    for (const animalId of solicitud.animalIds) {
      const salida = { animalId, fecha: solicitud.fecha, tipo: 'venta' as const, ventaId };
      const nueva = { ...salida, causa: null, detalleDeCausa: null, pesoKg: null, observaciones: null };
      const registrada = await this.dependencias.salidas.registrar(operador, {
        ...nueva,
        forzarRetiro: solicitud.forzarRetiro,
      });
      avisos.push(...registrada.avisos);
    }
    return avisos;
  }
}

function avisosDeLaGuia(solicitud: SolicitudDeVenta): AvisoDeSalida[] {
  if (solicitud.guiaDeMovilizacion !== null) return [];
  const mensaje = 'La venta no lleva guía de movilización: regístrela cuando la tenga.';
  return [{ codigo: 'guia_de_movilizacion_faltante', mensaje }];
}
