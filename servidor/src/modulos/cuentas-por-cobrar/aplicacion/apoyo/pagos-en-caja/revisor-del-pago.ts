import { exigirDteEnReciboDeCobro } from '../../../dominio/cobros/anticipos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DatosDeAnticipo } from '../../../dominio/cobros/anticipos.js';
import { repartirPorClase, type ParteDelPago } from '../../../dominio/cobros/clases-de-recibo.js';
import {
  exigirFechaDelCobro,
  exigirMontoDelCobro,
  exigirQueCabenEnCadaCargo,
  fechaMinimaDelCobro,
  sumaDe,
  type CargoParaCobrar,
} from '../../../dominio/cobros/lineas-del-cobro.js';
import { datosDelMedioDeCaja } from '../../../dominio/cobros/medios-de-caja.js';
import type { DatosDelMedio, MedioDeCobro } from '../../../dominio/cobros/medios-del-cobro.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import { FuncionNoDisponible } from '../../../dominio/errores-de-funciones.js';
import type { AplicacionACargo } from '../../../dominio/reparto-de-abono.js';
import type { Turno } from '../../../dominio/turno.js';
import type { PeticionDePagoEnCaja } from '../../dto/pago-en-caja.dto.js';
import { revisarElAnticipo } from '../cobros/anticipo-del-cobro.js';
import { CargosDelCobro } from '../cobros/cargos-del-cobro.js';
import { exigirDesdeElInicio } from '../fecha-desde-el-inicio.js';
import type { DependenciasDePagoEnCaja } from './dependencias-de-pagos-en-caja.js';

/** Todo lo que se comprobó de un pago antes de guardarlo. */
export interface PagoRevisado {
  turno: Turno;
  fecha: string;
  clienteNombre: string;
  medio: DatosDelMedio & { medio: MedioDeCobro };
  /** Los recibos que salen de este pago, en el orden en que se numeran. */
  partes: ParteDelPago[];
  cargos: Map<string, CargoParaCobrar>;
  anticipo: DatosDeAnticipo | null;
  avisos: string[];
}

export interface CargosDelPago {
  lineas: AplicacionACargo[];
  cargos: Map<string, CargoParaCobrar>;
}

/** Comprueba un pago en caja: la caja encendida, el turno abierto, el medio, lo que se debe y los recibos que salen. */
export class RevisorDelPago {
  private readonly cargos: CargosDelCobro;

  constructor(private readonly dependencias: DependenciasDePagoEnCaja) {
    this.cargos = new CargosDelCobro(dependencias);
  }

  /** Bloquea los cargos en orden de id: dos pagos a la vez al mismo cargo hacen cola. */
  async bloquearCargos(clienteId: string, lineas: AplicacionACargo[]): Promise<CargosDelPago> {
    const indices = new Map(lineas.map(({ cargoId }, indice) => [cargoId, indice]));
    return { lineas, cargos: await this.cargos.cargar(clienteId, indices) };
  }

  /** @throws FuncionNoDisponible, TurnoNoAbierto, RecursoNoEncontrado y las reglas de cobros y pagos en caja. */
  async revisar(operador: Operador, pedido: PeticionDePagoEnCaja, deCargos: CargosDelPago): Promise<PagoRevisado> {
    const turno = await this.turnoAbierto(pedido.turnoId);
    const { lineas, cargos } = deCargos;
    const clienteNombre = await this.nombreDelCliente(pedido.clienteId);
    const medio = datosDelMedioDeCaja(await this.dependencias.pagos.medio(pedido.medioId), pedido);
    const montoCentavos = aCentavos(pedido.monto);
    exigirMontoDelCobro('caja', montoCentavos, { lineas, retenciones: [] });
    exigirQueCabenEnCadaCargo(cargos, { lineas, retenciones: [] });
    const fecha = await this.dependencias.reloj.hoy(operador);
    await this.exigirFecha(operador, { fecha, montoCentavos, deCargos });
    const { anticipo, avisos } = await revisarElAnticipo(this.dependencias, operador, {
      forma: 'caja',
      anticipo: pedido.anticipo,
      lineas,
      montoCentavos,
      fecha,
    });
    const claseDelSaldo = pedido.claseDelSaldoAFavor;
    const partes = repartirPorClase({ montoCentavos, lineas, cargos, claseDelSaldo });
    // Un anticipo sale en un solo recibo.
    exigirDteEnReciboDeCobro(anticipo, partes[0]!.clase);
    return { turno, fecha, clienteNombre, medio, partes, cargos, anticipo, avisos };
  }

  /** Hoy: ni antes de lo que abona, ni (con saldos iniciales o dinero suelto) antes del inicio. */
  private async exigirFecha(
    operador: Operador,
    { fecha, montoCentavos, deCargos }: { fecha: string; montoCentavos: number; deCargos: CargosDelPago },
  ): Promise<void> {
    const documentos = [...deCargos.cargos.values()].map(({ documento }) => documento);
    const emisiones = documentos.map(({ fechaEmision }) => fechaEmision);
    exigirFechaDelCobro(fecha, { hoy: fecha, minima: fechaMinimaDelCobro(emisiones) });
    await exigirDesdeElInicio(this.dependencias.cargaInicial, operador, {
      fecha,
      deudaInicial: hayDeSaldoInicial(documentos),
      dineroSinDocumento: montoCentavos > sumaDe(deCargos.lineas),
    });
  }

  private async turnoAbierto(turnoId: string): Promise<Turno> {
    const { entorno, turnos } = this.dependencias;
    if (!(await entorno.cajaEncendida())) throw new FuncionNoDisponible('caja');
    const turno = await turnos.bloquear(turnoId, 'compartir');
    if (!turno) throw new RecursoNoEncontrado('El turno');
    turno.exigirAbierto();
    return turno;
  }

  private async nombreDelCliente(clienteId: string): Promise<string> {
    const nombre = await this.dependencias.lecturas.nombreDelCliente(clienteId);
    if (nombre === null) throw new RecursoNoEncontrado('El cliente');
    return nombre;
  }
}
