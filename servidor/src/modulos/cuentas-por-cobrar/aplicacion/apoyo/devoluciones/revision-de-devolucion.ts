import { tocaElSaldoMarcado } from '../../../dominio/saldo-marcado.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirDineroYaLibre, motivoValido } from '../../../dominio/aplicacion-de-abono.js';
import { exigirOrigenesValidos, type OrigenDeDevolucion } from '../../../dominio/devolucion.js';
import {
  exigirDatosDelMedio,
  exigirMedioDisponible,
  exigirQuienRecibe,
  type DatosDelPago,
  type MedioDeDevolucion,
} from '../../../dominio/medios-de-devolucion.js';
import { esEfectivoPorDepositar, exigirFechaDeSaldo, type CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import { exigirDesdeElInicio } from '../fecha-desde-el-inicio.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';
import { OrigenesDeDevolucion } from './origenes-de-devolucion.js';

export interface PeticionDeDevolucion extends DatosDelPago {
  clienteId: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
  motivo: string;
  origenes: Array<{ cobroId?: string | undefined; abonoId?: string | undefined; monto: string }>;
  /** Quién recibe el dinero. */
  recibidoPor?: string | undefined;
  /** Si el dinero lo entregó otra persona que quien la registra. */
  entregadoPor?: string | undefined;
  /** Si el dinero salió de un cobro directo: la autorización de una persona distinta de quien lo cobró. */
  autorizacionId?: string | undefined;
}

export interface DevolucionRevisada {
  fecha: string;
  clienteNombre: string;
  motivo: string;
  medio: MedioDeDevolucion;
  recibidoPor: string;
  bancosActivo: boolean;
  origenes: OrigenDeDevolucion[];
  cobros: CobroConSaldo[];
  /** Parte sale de lo que dejó una devolución fuera de plazo (sin nota). */
  fueraDePlazo: boolean;
}

const origenesPedidos = (pedido: PeticionDeDevolucion): OrigenDeDevolucion[] =>
  pedido.origenes.map(({ cobroId, abonoId, monto }) => ({
    cobroId: cobroId ?? null,
    abonoId: abonoId ?? null,
    montoCentavos: aCentavos(monto),
  }));

interface Procedencia {
  origenes: readonly OrigenDeDevolucion[];
  cobros: readonly CobroConSaldo[];
}

/** Ninguna nota y todos los recibos con su efectivo directo todavía guardado. */
const soloEfectivoPorDepositar = ({ origenes, cobros }: Procedencia): boolean =>
  origenes.every(({ cobroId }) => cobroId !== null) && cobros.every(esEfectivoPorDepositar);

/** Todo lo que se comprueba antes de devolver: el cliente, de dónde sale, con qué medio y a quién se entrega. */
export class RevisionDeLaDevolucion {
  private readonly procedencia: OrigenesDeDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolver) {
    this.procedencia = new OrigenesDeDevolucion(dependencias);
  }

  async revisar(operador: Operador, pedido: PeticionDeDevolucion): Promise<DevolucionRevisada> {
    const { clientes, reloj } = this.dependencias;
    const motivo = motivoValido(pedido.motivo);
    const recibidoPor = exigirQuienRecibe(pedido.recibidoPor);
    const origenes = origenesPedidos(pedido);
    exigirOrigenesValidos(origenes);
    const clienteNombre = await clientes.nombreDelCliente(pedido.clienteId);
    if (clienteNombre === null) throw new RecursoNoEncontrado('El cliente');
    const { cobros, fechas, notas, libres, hayInicial } = await this.procedencia.revisar(pedido.clienteId, origenes);
    const entrega = await this.medio(operador, pedido, { origenes, cobros });
    const hoy = await reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    exigirFechaDeSaldo(fecha, hoy, { hechos: fechas, documentos: notas });
    exigirDineroYaLibre(fecha, await this.dependencias.liberaciones.ultima(origenes));
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, { fecha, favorInicial: hayInicial });
    const fueraDePlazo = await this.tocaLoMarcado(origenes, libres);
    return { fecha, clienteNombre, motivo, recibidoPor, origenes, cobros, fueraDePlazo, ...entrega };
  }

  /** Algo de lo que sale viene de una devolución fuera de plazo, directa o heredada. */
  private async tocaLoMarcado(
    origenes: DevolucionRevisada['origenes'],
    libres: ReadonlyMap<string, number>,
  ): Promise<boolean> {
    const marcados = await this.dependencias.saldosDeDevoluciones.marcadoDeAbonos([...libres.keys()]);
    return origenes.some(({ abonoId, montoCentavos }) => {
      const marcado = abonoId ? (marcados.get(abonoId) ?? 0) : 0;
      return marcado > 0 && tocaElSaldoMarcado(montoCentavos, libres.get(abonoId!)!, marcado);
    });
  }

  private async medio(operador: Operador, pedido: PeticionDeDevolucion, procedencia: Procedencia) {
    const { entorno } = this.dependencias;
    const bancosActivo = await entorno.bancosActivo(operador);
    const medio = exigirMedioDisponible(pedido.medio, {
      bancosActivo,
      cajaEncendida: await entorno.cajaEncendida(),
      soloEfectivoPorDepositar: soloEfectivoPorDepositar(procedencia),
    });
    exigirDatosDelMedio({ ...pedido, medio }, bancosActivo);
    return { medio, bancosActivo };
  }
}
