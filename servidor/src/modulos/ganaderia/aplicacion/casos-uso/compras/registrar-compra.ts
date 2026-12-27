import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { avisoDeFacturaEspecial } from '../../../dominio/avisos-fiscales-de-baja.js';
import { Compra } from '../../../dominio/compra.js';
import { CompraDeGanadoRegistrada } from '../../../dominio/eventos-de-salidas.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirUnaSolaForma } from '../../../dominio/reglas-de-compras-y-ventas.js';
import { CompraInvalida } from '../../../dominio/errores-de-salidas.js';
import { PROPIEDAD_PROPIA } from '../../../dominio/propiedad.js';
import type { AvisoDeSalida, ResultadoDeCompra, SolicitudDeCompra } from '../../dto/compra.dto.js';
import { exigirAretesLibres } from './aretes-de-la-compra.js';
import { compraYaRegistrada, ingresarCabezas } from './cabezas-de-la-compra.js';
import { CORRELATIVO_DE_COMPRAS, type DependenciasDeCompras } from './dependencias-de-compras.js';
import { publicarCompra } from './eventos-de-compras.js';
import { fichaDeCompraParaElOperador, ligarLineasDelLibro } from './fichas-de-compras.js';

const sinRepetidos = (avisos: AvisoDeSalida[]): AvisoDeSalida[] => [
  ...new Map(avisos.map((aviso) => [`${aviso.codigo}|${aviso.mensaje}`, aviso])).values(),
];

export class RegistrarCompra {
  constructor(private readonly dependencias: DependenciasDeCompras) {}

  /**
   * Registra la compra de ganado y da de alta a sus animales (o, con `lineasDeLote`, suma las cabezas a lotes propios de
   * la finca; exige `claveDeCaptura`, y repetirla devuelve la compra ya guardada). Sus animales se dan de alta (origen `compra`, propiedad de la empresa) en la finca y la
   * fecha de la compra, con las mismas reglas del alta de un animal. Las líneas del Libro de compras se ligan si se
   * dan. Si la empresa está en el régimen general y no hay línea del libro, avisa de la factura especial.
   * @throws PeriodoCerradoEnGanaderia si la fecha cae dentro del cierre de Ganadería.
   * @throws FechaFutura si la fecha es posterior a hoy.
   * @throws CompraInvalida si las cabezas, el peso, el precio, la guía o el vendedor no cumplen las reglas.
   * @throws RecursoNoEncontrado si la finca, el vendedor, una línea del libro o algo de un animal no existen o no se ven.
   * @throws LineaDelLibroYaLigada si una línea del libro ya alimenta otra compra.
   * @throws ClaveDeCapturaReutilizada si la clave ya guardó otra cosa.
   * @throws RecursoDuplicado si algún arete ya está en el hato (dice cuál y en qué renglón).
   * @throws las del alta de un animal (categoría, especie no habilitada…).
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeCompra): Promise<ResultadoDeCompra> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const previa = await compraYaRegistrada(this.dependencias, operador, solicitud);
      const { compraId, avisos } = previa
        ? { compraId: previa, avisos: [] }
        : await this.registrar(operador, solicitud);
      return {
        compra: await fichaDeCompraParaElOperador(this.dependencias, operador, compraId),
        avisos: await this.avisos(operador, solicitud, avisos),
      };
    });
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeCompra) {
    const { hato } = this.dependencias;
    exigirFechaNoFutura(solicitud.fecha, await hato.reloj.hoy(operador), 'Fecha de la compra');
    await hato.cierre.exigirAbierto(solicitud.fecha);
    await exigirAretesLibres(hato.repositorio, solicitud.animales);
    const compra = await this.crear(operador, solicitud);
    const { lineasDeLote: cabezas = [], claveDeCaptura = null } = solicitud;
    await ingresarCabezas(this.dependencias, operador, { compra, lineas: cabezas, claveDeCaptura });
    const avisos = await this.darDeAltaAlGanado(operador, { compra, solicitud });
    const compraId = compra.id.valor;
    await ligarLineasDelLibro(this.dependencias, { compraId, nuevas: solicitud.lineasDelLibro });
    const lineas = await this.dependencias.consultas.lineas(compraId);
    await publicarCompra(this.dependencias, operador, { compra, evento: CompraDeGanadoRegistrada, lineas });
    return { compraId, avisos };
  }

  /** La compra va a una finca que el operador ve; el vendedor se lee de Terceros (el nombre sale de su registro). */
  private async crear(operador: Operador, solicitud: SolicitudDeCompra): Promise<Compra> {
    const { repositorio, correlativos, hato } = this.dependencias;
    await hato.localidades.exigir(solicitud.localidadId);
    const lineasDeLote = solicitud.lineasDeLote ?? [];
    exigirUnaSolaForma({ animales: solicitud.animales.length, lineas: lineasDeLote.length }, CompraInvalida);
    const proveedor = solicitud.proveedorId
      ? await hato.terceros.nombreDe(solicitud.proveedorId)
      : (solicitud.proveedor ?? '');
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_COMPRAS, solicitud.fecha);
    const { animales, lineasDelLibro, lineasDeLote: _lineas, claveDeCaptura: _clave, ...datos } = solicitud;
    const compra = Compra.registrar(Identificador.desde(operador.empresaId), {
      ...datos,
      proveedor,
      cabezas: lineasDeLote.reduce((total, linea) => total + linea.cabezas, animales.length),
      numero,
      anioDeNumero: anio,
    });
    await repositorio.agregar(compra);
    return compra;
  }

  /**
   * Cada animal entra con el mismo alta de los animales, ligado a la compra (la compra ya está guardada: su llave existe).
   * Todos suelen ir al mismo potrero: un aviso igual en varias altas sale una sola vez.
   */
  private async darDeAltaAlGanado(
    operador: Operador,
    { compra, solicitud }: { compra: Compra; solicitud: SolicitudDeCompra },
  ): Promise<AvisoDeSalida[]> {
    const avisos: AvisoDeSalida[] = [];
    for (const animal of solicitud.animales) {
      const alta = { ...animal, ...PROPIEDAD_PROPIA, origen: 'compra' as const };
      const { fecha: fechaDeAlta, localidadId } = solicitud;
      const registrada = await this.dependencias.altas.registrar(
        operador,
        { ...alta, fechaDeAlta, localidadId },
        { compraId: compra.id.valor },
      );
      avisos.push(...registrada.avisos);
    }
    return sinRepetidos(avisos);
  }

  /** Los avisos del alta de cada animal, más la factura especial y la guía de movilización si faltan. */
  private async avisos(
    operador: Operador,
    solicitud: SolicitudDeCompra,
    delAlta: AvisoDeSalida[],
  ): Promise<AvisoDeSalida[]> {
    const regimenGeneral = await this.dependencias.regimen.esGeneral(operador, solicitud.fecha);
    const mensaje = avisoDeFacturaEspecial({ conLineaDelLibro: solicitud.lineasDelLibro.length > 0, regimenGeneral });
    const avisos = [...delAlta];
    if (mensaje) avisos.push({ codigo: 'factura_especial', mensaje });
    if (solicitud.guiaDeMovilizacion === null)
      avisos.push({
        codigo: 'guia_de_movilizacion_faltante',
        mensaje: 'La compra no lleva guía de movilización: regístrela cuando la tenga.',
      });
    return avisos;
  }
}
