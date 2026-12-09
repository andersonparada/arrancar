import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisosDeAnticipo,
  esAnticipo,
  revisarAnticipo,
  type DatosDeAnticipo,
} from '../../../dominio/cobros/anticipos.js';
import { DteDeAnticipoRepetido } from '../../../dominio/cobros/errores-de-anticipos.js';
import {
  exigirFechaDelCobro,
  exigirMontoDelCobro,
  exigirQueCabenEnCadaCargo,
  fechaMinimaDelCobro,
  saldoAFavorDelCobro,
  type CargoParaCobrar,
  type RetencionPorAplicar,
} from '../../../dominio/cobros/lineas-del-cobro.js';
import { exigirDatosDelMedio, exigirMedio, type DatosDelMedio } from '../../../dominio/cobros/medios-del-cobro.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AplicacionACargo } from '../../../dominio/reparto-de-abono.js';
import { CargosDelCobro } from './cargos-del-cobro.js';
import type { DependenciasDeCobrar } from './dependencias-de-cobros.js';
import { OrigenDelDinero, type DineroPorRecibir } from './origen-del-dinero.js';
import type { PeticionDeCobro } from './peticion-de-cobro.js';
import { RetencionesDelCobro } from './retenciones-del-cobro.js';

/** Todo lo que se comprobó de un cobro antes de guardarlo. */
export interface CobroRevisado {
  fecha: string;
  clienteNombre: string;
  medio: DatosDelMedio;
  dinero: DineroPorRecibir;
  lineas: AplicacionACargo[];
  retenciones: RetencionPorAplicar[];
  cargos: Map<string, CargoParaCobrar>;
  anticipo: DatosDeAnticipo | null;
  avisos: string[];
}

/** En qué línea del cobro vino cada cargo (las retenciones de un cargo sin línea señalan la primera). */
function indicesDe(
  lineas: readonly AplicacionACargo[],
  retenciones: readonly RetencionPorAplicar[],
): Map<string, number> {
  const indices = new Map(lineas.map(({ cargoId }, indice) => [cargoId, indice]));
  for (const { cargoId } of retenciones) if (!indices.has(cargoId)) indices.set(cargoId, 0);
  return indices;
}

/**
 * Comprueba un cobro antes de guardarlo: el permiso del directo, el medio y sus datos, el dinero (que se bloquea
 * primero si viene de una nota de Bancos), las retenciones, los cargos bloqueados, que todo quepa en lo que se debe, la
 * fecha y el anticipo. No escribe nada propio: solo bloquea filas y pide a Libro de ventas las retenciones informadas.
 */
export class RevisorDelCobro {
  private readonly origen: OrigenDelDinero;
  private readonly cargos: CargosDelCobro;
  private readonly retenciones: RetencionesDelCobro;

  constructor(private readonly dependencias: DependenciasDeCobrar) {
    this.origen = new OrigenDelDinero(dependencias);
    this.cargos = new CargosDelCobro(dependencias);
    this.retenciones = new RetencionesDelCobro(dependencias);
  }

  /** @throws las del dominio de cobros y de anticipos, y AccesoDenegado, RecursoNoEncontrado. */
  async revisar(operador: Operador, pedido: PeticionDeCobro, lineas: AplicacionACargo[]): Promise<CobroRevisado> {
    if (pedido.forma === 'directo' && !pedido.puedeCobrarDirecto) throw new AccesoDenegado();
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    const clienteNombre = await this.nombreDelCliente(pedido.clienteId);
    const medio = await this.medio(operador, pedido);
    const dinero = await this.origen.preparar(pedido);
    const { retenciones, avisos: avisosFiscales } = await this.retenciones.resolver(operador, pedido);
    exigirMontoDelCobro(pedido.forma, dinero.montoCentavos, { lineas, retenciones });
    const cargos = await this.cargos.cargar(pedido.clienteId, indicesDe(lineas, retenciones));
    exigirQueCabenEnCadaCargo(cargos, { lineas, retenciones });
    const fechas = [...[...cargos.values()].map(({ documento }) => documento.fechaEmision), dinero.nota?.fecha ?? null];
    exigirFechaDelCobro(fecha, { hoy, minima: fechaMinimaDelCobro(fechas.filter((f): f is string => f !== null)) });
    const { anticipo, avisos } = await this.anticipo(operador, pedido, { lineas, dinero, fecha });
    const avisosTodos = [...avisosFiscales, ...avisos];
    return { fecha, clienteNombre, medio, dinero, lineas, retenciones, cargos, anticipo, avisos: avisosTodos };
  }

  private async nombreDelCliente(clienteId: string): Promise<string> {
    const nombre = await this.dependencias.lecturas.nombreDelCliente(clienteId);
    if (nombre === null) throw new RecursoNoEncontrado('El cliente');
    return nombre;
  }

  /** El medio según la forma y lo que la empresa tiene encendido; la caja y Bancos solo importan al cobro directo. */
  private async medio(operador: Operador, pedido: PeticionDeCobro): Promise<DatosDelMedio> {
    const { entorno } = this.dependencias;
    const directo = pedido.forma === 'directo';
    const medio = exigirMedio(pedido.forma, pedido.medio, {
      cajaEncendida: directo ? await entorno.cajaEncendida() : false,
      bancosActivo: directo ? await entorno.bancosActivo(operador) : false,
    });
    return exigirDatosDelMedio(pedido.forma, {
      medio,
      referencia: pedido.referencia ?? null,
      bancoDelCheque: pedido.bancoDelCheque ?? null,
    });
  }

  /** Los datos del anticipo, sus avisos (de dos ramas en servicios) y que su recibo no esté en otro cobro. */
  private async anticipo(
    operador: Operador,
    pedido: PeticionDeCobro,
    { lineas, dinero, fecha }: { lineas: readonly AplicacionACargo[]; dinero: DineroPorRecibir; fecha: string },
  ): Promise<{ anticipo: DatosDeAnticipo | null; avisos: string[] }> {
    const { configuracion, entorno, cobros } = this.dependencias;
    const esUnAnticipo = esAnticipo(pedido.forma, lineas.length);
    const tratamiento = await configuracion.tratamientoDeAnticipos(operador);
    const anticipo = revisarAnticipo(pedido.anticipo, { esUnAnticipo, tratamiento });
    if (anticipo?.dte && (await cobros.dteDeAnticipoUsado(anticipo.dte.autorizacionFel))) {
      throw new DteDeAnticipoRepetido();
    }
    const regimenGeneral = anticipo?.naturaleza === 'servicio' && (await entorno.regimenGeneral(operador, fecha));
    const avisos = anticipo ? avisosDeAnticipo(anticipo, { regimenGeneral }) : [];
    const aFavor = saldoAFavorDelCobro(dinero.montoCentavos, lineas);
    if (aFavor > 0) avisos.push(`Quedan Q${deCentavos(aFavor)} a favor del cliente.`);
    return { anticipo, avisos };
  }
}
