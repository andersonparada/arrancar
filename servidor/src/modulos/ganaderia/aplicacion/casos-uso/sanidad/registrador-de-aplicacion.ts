import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { AplicacionSanitaria, type DatosDeAplicacion } from '../../../dominio/aplicacion-sanitaria.js';
import { AnimalDadoDeBaja } from '../../../dominio/errores-de-lotes.js';
import { ProductoSanitarioInactivo } from '../../../dominio/errores-de-sanidad.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { JornadaCerrada, JornadaInvalida } from '../../../dominio/jornada.js';
import type { ProductoSanitario } from '../../../dominio/producto-sanitario.js';
import { exigirDiasDeRetiro } from '../../../dominio/reglas-de-la-aplicacion.js';
import { exigirRetiroConfirmado, retirosDeLaAplicacion } from '../../../dominio/retiro.js';
import { exigirDentroDeLaVida } from '../../../dominio/vida-del-animal.js';
import type { AplicacionRegistradaDto, SolicitudDeAplicacion } from '../../dto/aplicacion-sanitaria.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { jornadaExistente } from '../jornadas/dependencias-de-jornadas.js';
import type { DependenciasDeSanidad } from './dependencias-de-sanidad.js';
import { articuloDelProducto, descargarAplicacion } from './descarga-de-aplicacion.js';

type DatosPedidos = DatosDeAplicacion & { animalId: string };

/**
 * Registra una aplicación dentro de la unidad de trabajo de quien llama (la aplicación suelta, o cada fila de la serie
 * de la jornada). Aquí viven las reglas que comparten: la vida del animal, el producto activo, los retiros calculados
 * con los días del producto (o los de la etiqueta), la jornada abierta de su finca y la clave de captura que hace
 * idempotente el reintento (§12.3).
 */
export class RegistradorDeAplicacion {
  constructor(private readonly dependencias: DependenciasDeSanidad) {}

  /**
   * @throws RecursoNoEncontrado si el animal, el producto o la jornada no existen o el operador no los ve.
   * @throws AplicacionInvalida, FechaFutura o EventoFueraDeLaVida si no cumple las reglas.
   * @throws AnimalDadoDeBaja si el animal ya salió del hato; ProductoSanitarioInactivo si el producto está inactivo.
   * @throws RetiroSinConfirmar si fuera de bovinos y búfalos faltan los días de la etiqueta.
   * @throws JornadaCerrada o JornadaInvalida si la jornada no admite la aplicación.
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otra aplicación.
   */
  async registrar(operador: Operador, solicitud: SolicitudDeAplicacion): Promise<AplicacionRegistradaDto> {
    const { consultas, animales } = this.dependencias;
    const animal = await animalExistente(animales, solicitud.animalId);
    const producto = await this.producto(solicitud.productoId);
    const pedido = this.datosPedidos(solicitud, producto);
    const previo = await this.reintento(operador, pedido);
    if (previo) return { aplicacion: await consultas.obtener(previo), repetido: true };
    const articuloId = solicitud.descarga ? articuloDelProducto(producto) : null;
    exigirRetiroConfirmado(animal.instantanea().especie, {
      leche: solicitud.diasDeRetiroDeLeche,
      carne: solicitud.diasDeRetiroDeCarne,
    });
    await this.exigirQuePuedaAplicarse(operador, { animal, producto, pedido });
    const aplicacion = AplicacionSanitaria.registrar(Identificador.desde(operador.empresaId), pedido.animalId, pedido);
    if (!(await this.dependencias.repositorio.agregar(aplicacion))) return this.alChocar(operador, pedido);
    if (solicitud.descarga && articuloId) {
      const { localidadId } = animal.instantanea();
      const datos = { operador, aplicacion, descarga: solicitud.descarga, articuloId, localidadId };
      await descargarAplicacion(this.dependencias, datos);
    }
    return { aplicacion: await consultas.obtener(aplicacion.id.valor), repetido: false };
  }

  private async producto(productoId: string): Promise<ProductoSanitario> {
    const producto = await this.dependencias.productos.buscar(Identificador.desde(productoId));
    if (!producto) throw new RecursoNoEncontrado('El producto sanitario');
    return producto;
  }

  /** Los retiros salen de los días que dio quien aplica o, si no dio, de los del producto. */
  private datosPedidos(solicitud: SolicitudDeAplicacion, producto: ProductoSanitario): DatosPedidos {
    const { diasDeRetiroDeLeche, diasDeRetiroDeCarne, descarga: _descarga, ...datos } = solicitud;
    const delProducto = producto.instantanea();
    const dias = {
      leche: diasDeRetiroDeLeche ?? delProducto.diasDeRetiroDeLeche,
      carne: diasDeRetiroDeCarne ?? delProducto.diasDeRetiroDeCarne,
    };
    exigirDiasDeRetiro(dias);
    return { ...datos, ...retirosDeLaAplicacion(solicitud.fecha, dias) };
  }

  /** La aplicación que ya creó esa clave, si el contenido y quien la registró son los mismos. */
  private async reintento(operador: Operador, pedido: DatosPedidos): Promise<string | null> {
    if (pedido.claveDeCaptura === null) return null;
    const guardada = await this.dependencias.repositorio.buscarPorClave(pedido.claveDeCaptura);
    if (!guardada) return null;
    if (guardada.registradaPor !== operador.usuarioId || !guardada.aplicacion.coincideCon(pedido))
      throw new ClaveDeCapturaReutilizada();
    return guardada.aplicacion.id.valor;
  }

  /** No se guardó: la misma clave la ganó otra solicitud a la vez. */
  private async alChocar(operador: Operador, pedido: DatosPedidos): Promise<AplicacionRegistradaDto> {
    const previo = await this.reintento(operador, pedido);
    if (!previo) throw new ClaveDeCapturaReutilizada();
    return { aplicacion: await this.dependencias.consultas.obtener(previo), repetido: true };
  }

  private async exigirQuePuedaAplicarse(
    operador: Operador,
    { animal, producto, pedido }: { animal: Animal; producto: ProductoSanitario; pedido: DatosPedidos },
  ): Promise<void> {
    const { estado, fechaDeAlta } = animal.instantanea();
    if (estado !== 'en_hato') throw new AnimalDadoDeBaja('El animal ya salió del hato: no se le aplica nada.');
    if (!producto.instantanea().activo)
      throw new ProductoSanitarioInactivo('El producto está inactivo: reactívelo o elija otro.');
    exigirFechaNoFutura(pedido.fecha, await this.dependencias.reloj.hoy(operador), 'Fecha de la aplicación');
    exigirDentroDeLaVida(pedido.fecha, { fechaDeAlta }, 'La aplicación');
    if (pedido.jornadaId !== null) await this.exigirJornadaAbierta(animal, pedido.jornadaId);
  }

  private async exigirJornadaAbierta(animal: Animal, jornadaId: string): Promise<void> {
    const jornada = (await jornadaExistente(this.dependencias.jornadas, jornadaId)).instantanea();
    if (jornada.cerrada) throw new JornadaCerrada('La jornada está cerrada: no admite más aplicaciones.');
    if (jornada.localidadId !== animal.instantanea().localidadId)
      throw new JornadaInvalida('El animal está en otra finca que la jornada.');
  }
}
