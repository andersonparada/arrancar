import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirDteEnReciboDeCobro, type DatosDeAnticipo } from '../../../dominio/cobros/anticipos.js';
import { claseUnicaDeRecibo, type ClaseDeRecibo } from '../../../dominio/cobros/clases-de-recibo.js';
import {
  exigirFechaDelCobro,
  exigirMontoDelCobro,
  exigirQueCabenEnCadaCargo,
  fechaMinimaDelCobro,
  sumaDe,
  type CargoParaCobrar,
  type RetencionPorAplicar,
} from '../../../dominio/cobros/lineas-del-cobro.js';
import { exigirDatosDelMedio, exigirMedio, type DatosDelMedio } from '../../../dominio/cobros/medios-del-cobro.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import type { AplicacionACargo } from '../../../dominio/reparto-de-abono.js';
import { exigirDesdeElInicio } from '../fecha-desde-el-inicio.js';
import { revisarElAnticipo } from './anticipo-del-cobro.js';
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
  /** Recibo de cobro o de pago, según lo que abona. */
  clase: ClaseDeRecibo;
  anticipo: DatosDeAnticipo | null;
  avisos: string[];
}

interface DatosDeLaFecha extends Pick<CobroRevisado, 'fecha' | 'cargos' | 'lineas' | 'dinero'> {
  hoy: string;
}

/** La del recibo único de oficina; un DTE de anticipo no puede quedar en un recibo de pago. */
function claseDelRecibo(
  cargos: CobroRevisado['cargos'],
  pedido: PeticionDeCobro,
  anticipo: DatosDeAnticipo | null,
): ClaseDeRecibo {
  const documentos = [...cargos.values()].map(({ documento }) => documento);
  const clase = claseUnicaDeRecibo(documentos, pedido.claseDelSaldoAFavor);
  exigirDteEnReciboDeCobro(anticipo, clase);
  return clase;
}

/** En qué línea del cobro vino cada cargo (las retenciones de un cargo sin línea señalan la primera). */
function indicesDe(
  lineas: readonly AplicacionACargo[],
  retenciones: ReadonlyArray<Pick<RetencionPorAplicar, 'cargoId'>>,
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
    const plan = await this.retenciones.planear(operador, pedido);
    exigirMontoDelCobro(pedido.forma, dinero.montoCentavos, { lineas, retenciones: plan.lineas });
    const cargos = await this.cargos.cargar(pedido.clienteId, indicesDe(lineas, plan.lineas));
    exigirQueCabenEnCadaCargo(cargos, { lineas, retenciones: plan.lineas });
    await this.exigirFecha(operador, { fecha, hoy, cargos, lineas, dinero });
    const resueltas = await this.retenciones.registrar(operador, pedido, { plan, cargos });
    const { anticipo, avisos } = await revisarElAnticipo(this.dependencias, operador, {
      forma: pedido.forma,
      anticipo: pedido.anticipo,
      lineas,
      montoCentavos: dinero.montoCentavos,
      fecha,
    });
    const clase = claseDelRecibo(cargos, pedido, anticipo);
    const conRetenciones = { retenciones: resueltas.retenciones, avisos: [...resueltas.avisos, ...avisos] };
    return { fecha, clienteNombre, medio, dinero, lineas, cargos, clase, anticipo, ...conRetenciones };
  }

  /** Ni futura, ni anterior a lo que toca, ni (si mueve la carga o entra dinero suelto) anterior al inicio. */
  private async exigirFecha(operador: Operador, { fecha, hoy, cargos, lineas, dinero }: DatosDeLaFecha): Promise<void> {
    const documentos = [...cargos.values()].map(({ documento }) => documento);
    const fechas = [...documentos.map(({ fechaEmision }) => fechaEmision), dinero.nota?.fecha ?? null];
    exigirFechaDelCobro(fecha, { hoy, minima: fechaMinimaDelCobro(fechas.filter((f): f is string => f !== null)) });
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, {
      fecha,
      deudaInicial: hayDeSaldoInicial(documentos),
      dineroSinDocumento: dinero.montoCentavos > sumaDe(lineas),
    });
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
}
