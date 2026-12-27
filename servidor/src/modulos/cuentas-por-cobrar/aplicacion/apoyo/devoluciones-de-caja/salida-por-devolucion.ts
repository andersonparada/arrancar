import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { TurnoDeDevolucionRequerido } from '../../../dominio/errores-de-credito.js';
import { AutorizacionRequerida } from '../../../dominio/errores-de-turnos.js';
import { EfectivoInsuficienteParaDevolver } from '../../../dominio/errores-de-devolucion-de-caja.js';
import { MovimientoDeCaja } from '../../../dominio/movimiento-de-caja.js';
import type { Turno } from '../../../dominio/turno.js';
import type { AutorizacionesDeCaja } from '../../puertos/puertos-de-autorizaciones.js';
import type {
  CatalogoDeCaja,
  PartidasDelTurno,
  RepositorioDeMovimientos,
} from '../../puertos/puertos-de-movimientos.js';
import type { RepositorioDeTurnos } from '../../puertos/puertos-de-turnos.js';
import { esperadoActual } from '../arqueos/dependencias-de-arqueos.js';
import { CORRELATIVO_DE_MOVIMIENTOS } from '../movimientos/dependencias-de-movimientos.js';
import { AutorizacionesDeVenta } from '../ventas/autorizaciones-de-venta.js';

export interface DependenciasDeDevolucionDeCaja {
  turnos: RepositorioDeTurnos;
  partidas: PartidasDelTurno;
  movimientos: RepositorioDeMovimientos;
  catalogo: CatalogoDeCaja;
  correlativos: Correlativos;
  autorizaciones: AutorizacionesDeCaja;
}

/** Dinero que hay que sacar del turno de hoy para devolverlo. */
export interface DineroPorDevolver {
  medioId: string;
  esEfectivo: boolean;
  montoCentavos: number;
  /** El pago de venta que devuelve, o el movimiento del recibo que contrarresta. */
  pagoDeVentaId?: string;
  movimientoRelacionadoId?: string;
  devolucionDeVentaId?: string;
  referencia: string | null;
}

export interface AceptacionDeDevolucion {
  operador: Operador;
  turno: Turno;
  /** La venta o el recibo que se anula. */
  documentoId: string;
  salidas: readonly DineroPorDevolver[];
  autorizacionId: string | null;
  /** Quien autorizó la anulación: si es el responsable del turno, ya lo aceptó. */
  autorizadorDeLaAnulacion: string;
}

export interface Contramovimientos {
  turno: Turno;
  salidas: readonly DineroPorDevolver[];
  motivo: string;
  fecha: string;
  /** La aceptación del responsable del turno; nula si no hizo falta pedirla. */
  aceptacionId: string | null;
}

/** Lo que se firma al aceptar: el turno, lo que se anula y cuánto sale de cada medio. */
export function referenciaDeAceptacion(turnoId: string, documentoId: string, salidas: readonly DineroPorDevolver[]) {
  const porMedio = new Map<string, number>();
  salidas.forEach((s) => porMedio.set(s.medioId, (porMedio.get(s.medioId) ?? 0) + s.montoCentavos));
  const medios = [...porMedio].sort(([a], [b]) => a.localeCompare(b)).map(([medio, monto]) => `${medio}:${monto}`);
  return [turnoId, documentoId, medios.join(',')].join('|');
}

const suma = (salidas: readonly DineroPorDevolver[]) => salidas.reduce((total, s) => total + s.montoCentavos, 0);

/**
 * El dinero de un turno cerrado no se borra de su cierre: sale como devolución del turno abierto hoy en la misma caja,
 * con el efectivo suficiente y con la aceptación de quien responde por él.
 */
export class SalidaPorDevolucion {
  constructor(private readonly dependencias: DependenciasDeDevolucionDeCaja) {}

  /** El turno abierto de la caja con la fila bloqueada: nadie registra ni cierra mientras se revisa el efectivo. */
  async turnoDeLaCaja(cajaId: string): Promise<Turno | null> {
    const abierto = await this.dependencias.turnos.abiertoDeLaCaja(cajaId);
    if (!abierto) return null;
    const turno = await this.dependencias.turnos.bloquear(abierto.id.valor, 'actualizar');
    return turno?.instantanea().estado === 'abierto' ? turno : null;
  }

  /** @throws TurnoDeDevolucionRequerido */
  exigirTurno(turno: Turno | null): Turno {
    if (turno) return turno;
    throw new TurnoDeDevolucionRequerido('El turno del pago ya se cerró: abra uno en la misma caja para devolverlo.');
  }

  /**
   * Nadie carga una salida sobre el turno de un compañero sin que la acepte (S-10).
   * @returns la aceptación gastada, o nulo si el responsable es quien anula o quien autoriza.
   */
  async exigirAceptacion(aceptacion: AceptacionDeDevolucion): Promise<string | null> {
    const { operador, turno, documentoId, salidas, autorizadorDeLaAnulacion } = aceptacion;
    const { responsableId, cajaId } = turno.instantanea();
    if (responsableId === operador.usuarioId || responsableId === autorizadorDeLaAnulacion) return null;
    if (!aceptacion.autorizacionId) {
      throw new AutorizacionRequerida(
        'La devolución sale del turno de otra persona: ella debe aceptarla con su usuario.',
      );
    }
    const consumida = await new AutorizacionesDeVenta(this.dependencias.autorizaciones).gastar(operador, {
      autorizacionId: aceptacion.autorizacionId,
      operacion: {
        accion: 'aceptar_devolucion',
        cajaId,
        referencia: referenciaDeAceptacion(turno.id.valor, documentoId, salidas),
        montoEnCentavos: suma(salidas),
      },
    });
    if (consumida.autorizadaPor !== responsableId) {
      throw new TurnoDeDevolucionRequerido('La devolución la acepta quien responde por el turno abierto.');
    }
    return aceptacion.autorizacionId;
  }

  /** Con lo que ya se anuló, el cajón debe alcanzar para lo que sale. @throws EfectivoInsuficienteParaDevolver */
  async exigirEfectivo(turno: Turno, salidas: readonly DineroPorDevolver[]): Promise<void> {
    const { esperado } = await esperadoActual(this.dependencias, turno);
    if (esperado.efectivoEnCentavos < suma(salidas.filter((salida) => salida.esEfectivo))) {
      throw new EfectivoInsuficienteParaDevolver();
    }
  }

  /** @returns el id de cada movimiento, en el orden de las salidas. */
  async registrar({ turno, salidas, motivo, fecha, aceptacionId }: Contramovimientos): Promise<string[]> {
    const { catalogo, correlativos, movimientos } = this.dependencias;
    const { empresaId, cajaId } = turno.instantanea();
    const ids: string[] = [];
    for (const { medioId, montoCentavos, referencia, ...salida } of salidas) {
      const medio = await catalogo.medio(medioId);
      const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_MOVIMIENTOS, fecha);
      const movimiento = MovimientoDeCaja.registrar({
        empresaId: Identificador.desde<'Empresa'>(empresaId.valor),
        ...{ turnoId: turno.id.valor, cajaId, numero, anioDeNumero: anio, tipo: 'devolucion' },
        ...{ medioId, montoEnCentavos: montoCentavos, claseDelMedio: medio!.clase, referencia },
        movimientoRelacionadoId: salida.movimientoRelacionadoId ?? null,
        pagoDeVentaId: salida.pagoDeVentaId ?? null,
        devolucionDeVentaId: salida.devolucionDeVentaId ?? null,
        ...{ conceptoId: null, tipoDelConcepto: null, descripcion: motivo.slice(0, 200) },
        ...{ fotoArchivoId: null, autorizacionId: aceptacionId, claveDeIdempotencia: null, topeDeGastoEnCentavos: 0 },
      });
      await movimientos.agregar(movimiento);
      ids.push(movimiento.id.valor);
    }
    return ids;
  }
}
