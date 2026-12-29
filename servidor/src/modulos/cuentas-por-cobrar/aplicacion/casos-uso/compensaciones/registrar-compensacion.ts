import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AplicacionDeCompensacionEnElEvento } from '../../../../core/contratos/cuentas-por-cobrar-compensaciones.contratos.js';
import type { PagoDeCompensacionHecho } from '../../../../core/contratos/cuentas-por-pagar-compensaciones.contratos.js';
import { CORRELATIVO_DE_COMPENSACIONES, numeroDeCompensacion } from '../../../dominio/compensaciones/compensacion.js';
import { CompensacionEntreDistintos, CompensacionRepetidaYaAnulada } from '../../../dominio/compensaciones/errores.js';
import { CompensacionRegistrada } from '../../../dominio/compensaciones/eventos.js';
import { exigirFecha, exigirLados, exigirRespaldo, sumaDeLineas } from '../../../dominio/compensaciones/reglas.js';
import { revisarElUmbral } from '../../../dominio/compensaciones/umbral.js';
import { ClaveDeIdempotenciaReutilizada } from '../../errores-de-ventas.js';
import { anotarEnLaAuditoria } from '../../apoyo/compensaciones/auditar-las-mitades.js';
import type { DependenciasDeCompensaciones } from '../../apoyo/compensaciones/dependencias-de-compensaciones.js';
import { guardarLaCompensacion } from '../../apoyo/compensaciones/guardar-la-compensacion.js';
import {
  huellaDeCompensacion,
  porRegistrar,
  type CompensacionPorRegistrar,
  type PeticionDeCompensacion,
} from '../../apoyo/compensaciones/peticion-de-compensacion.js';
import { registrarElCobro } from '../../apoyo/compensaciones/registrar-el-cobro.js';
import { RevisorDeLoQueSeCobra } from '../../apoyo/compensaciones/revisar-lo-que-se-cobra.js';
import type { DetalleDeCompensacionDto } from '../../dto/compensacion.dto.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';
import { detalleDeCompensacion } from './leer-compensaciones.js';

const OTRO_CONTENIDO =
  'Esta compensación ya se había guardado con otros datos: revísela en la lista antes de anotar otra.';

interface CompensacionHecha {
  id: string;
  pedido: CompensacionPorRegistrar;
  numero: string;
  porCobrar: AplicacionDeCompensacionEnElEvento[];
}

interface Numero {
  numero: number;
  anio: number;
  texto: string;
}

/**
 * Compensa lo que se le debe a una persona o empresa con lo que ella debe: en una sola transacción, Cuentas por pagar
 * paga sus cargos sin dinero (primero, para bloquear en el orden de todo el sistema) y aquí se dan por cobrados los
 * nuestros. Si una mitad falla no queda ninguna. Un reintento con la misma clave devuelve la que ya se guardó.
 */
export class RegistrarCompensacion extends CasoDeUsoConFuncion<PeticionDeCompensacion, DetalleDeCompensacionDto> {
  readonly requisito = exento(
    'Exige la cartera él mismo después de Cuentas por pagar, para no invertir el orden en que se bloquea',
  );

  private readonly revisor: RevisorDeLoQueSeCobra;

  constructor(private readonly dependencias: DependenciasDeCompensaciones) {
    super(dependencias.guardia);
    this.revisor = new RevisorDeLoQueSeCobra(dependencias);
  }

  /**
   * @throws ClaveDeIdempotenciaReutilizada, CompensacionRepetidaYaAnulada, CompensacionEntreDistintos,
   * LadosQueNoCuadran, FechaDeCompensacionInvalida, lo que rechace Cuentas por pagar y las reglas de cada cargo.
   */
  protected async correr(operador: Operador, peticion: PeticionDeCompensacion): Promise<DetalleDeCompensacionDto> {
    const hash = huellaDeCompensacion(peticion);
    const previa = await this.previa(peticion.claveDeIdempotencia, hash);
    if (previa) return previa;
    const pedido = porRegistrar(peticion, await this.dependencias.reloj.hoy(operador));
    const terceroId = await this.exigirPeticion(operador, pedido);
    const numero = await this.numerar(pedido.fecha);
    const pagado = await this.pagar(operador, pedido, numero.texto);
    const umbral = await this.revisarUmbral(operador, pedido, pagado);
    await this.dependencias.guardia.exigir('cartera');
    const revisado = await this.revisor.revisar(operador, pedido);
    const registrado = await registrarElCobro(this.dependencias, operador, { pedido, revisado, numero: numero.texto });
    const id = await guardarLaCompensacion(this.dependencias, {
      ...{ pedido, hash, terceroId, numero, pagado, revisado, cobroId: registrado.cobro.id },
      avisoDelUmbral: umbral.avisoDelUmbral,
    });
    await anotarEnLaAuditoria(this.dependencias, { cobro: registrado.cobro, pagado, numero: numero.texto });
    await this.avisar(operador, { id, pedido, numero: numero.texto, porCobrar: registrado.aplicaciones });
    return detalleDeCompensacion(this.dependencias, id, [...umbral.avisos, ...registrado.avisos]);
  }

  /** Se decide con la mitad por pagar ya hecha: si se rechaza, la transacción entera se deshace. */
  private async revisarUmbral(
    operador: Operador,
    { tipoDeRespaldo, confirmoElUmbral }: CompensacionPorRegistrar,
    { bancarizacion }: PagoDeCompensacionHecho,
  ) {
    const politica = await this.dependencias.politicaDelUmbral.alLlegar(operador);
    return revisarElUmbral({ bancarizacion, tipoDeRespaldo, politica, confirmado: confirmoElUmbral });
  }

  private avisar(operador: Operador, hecha: CompensacionHecha): Promise<void> {
    const { id, pedido, numero, porCobrar } = hecha;
    const { clienteId, proveedorId, fecha } = pedido;
    const datos = {
      ...{ empresaId: operador.empresaId, compensacionId: id, numero, clienteId, proveedorId, fecha },
      ...{ montoCentavos: sumaDeLineas(pedido.porCobrar), porCobrar },
    };
    return this.dependencias.publicadorEventos.publicar([new CompensacionRegistrada(datos)]);
  }

  private async previa(clave: string, hash: string): Promise<DetalleDeCompensacionDto | null> {
    const existente = await this.dependencias.compensaciones.reservarClave(clave);
    if (!existente) return null;
    if (existente.hashDelContenido !== hash) throw new ClaveDeIdempotenciaReutilizada(OTRO_CONTENIDO);
    const detalle = await detalleDeCompensacion(this.dependencias, existente.id);
    if (detalle.estado === 'anulado') throw new CompensacionRepetidaYaAnulada(detalle.numero);
    return detalle;
  }

  /** @returns el tercero que es a la vez el cliente y el proveedor. */
  private async exigirPeticion(operador: Operador, pedido: CompensacionPorRegistrar): Promise<string> {
    exigirLados(pedido.porCobrar, pedido.porPagar);
    exigirFecha({ ...pedido, hoy: await this.dependencias.reloj.hoy(operador) });
    exigirRespaldo(pedido);
    const cliente = await this.dependencias.partes.delCliente(pedido.clienteId);
    const delProveedor = await this.dependencias.partes.terceroDelProveedor(pedido.proveedorId);
    if (!cliente || cliente.terceroId !== delProveedor) throw new CompensacionEntreDistintos();
    return cliente.terceroId;
  }

  private async numerar(fecha: string): Promise<Numero> {
    const siguiente = await this.dependencias.correlativos.siguiente(CORRELATIVO_DE_COMPENSACIONES, fecha);
    return { ...siguiente, texto: numeroDeCompensacion(siguiente.numero, siguiente.anio) };
  }

  private pagar(
    operador: Operador,
    pedido: CompensacionPorRegistrar,
    numero: string,
  ): Promise<PagoDeCompensacionHecho> {
    const { proveedorId, fecha, porPagar, confirmoSinRetencionPorPagar } = pedido;
    return this.dependencias.pagos.pagar(operador, {
      ...{ proveedorId, fecha, numero, lineas: porPagar },
      confirmoSinRetencion: confirmoSinRetencionPorPagar,
      conEscritura: pedido.tipoDeRespaldo === 'escritura_publica',
    });
  }
}
