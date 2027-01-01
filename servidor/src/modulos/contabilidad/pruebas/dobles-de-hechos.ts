import { clasificacionesDelEvento, EVENTOS_DE_CLASIFICACION } from '../dominio/hechos/movimientos-de-la-linea.js';
import { LLAVES_DEL_DOCUMENTO } from '../aplicacion/puertos/puertos-de-hechos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { LlaveDeEnlace, RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import type { LlavesDeEnlaceDeLosModulos } from '../aplicacion/puertos/enlaces.js';
import type {
  CalendarioContable,
  DatosDeProveedor,
  EventoConEstado,
  EventosPorProcesar,
  HechoGuardado,
  HechoPorAnotar,
  PartidasDeOrigen,
  ProveedoresParaPartidas,
  RepositorioDeHechos,
  ResolutorDeEnlaces,
} from '../aplicacion/puertos/puertos-de-hechos.js';
import type { EventoParaRegla, OrigenDePartida } from '../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../dominio/partida.js';
import { primerDiaAbiertoDesde } from '../dominio/primer-dia-abierto.js';
import type { PartidasEnMemoria, PeriodosEnMemoria } from './dobles-de-partidas.js';
import { RESUELTO_A_MANO } from '../dominio/hechos/estado-de-hecho.js';

/** La bandeja de hechos de una sola empresa, en memoria. */
export class HechosEnMemoria implements RepositorioDeHechos {
  readonly guardados = new Map<string, HechoPorAnotar & { intentos: number }>();

  /** Cuántas veces se pidió el candado de contabilizar, y qué se hizo en cada pedido (para revisar el orden). */
  readonly candados: string[] = [];

  async bloquearContabilizacion(): Promise<void> {
    this.candados.push('contabilizar');
  }

  async buscarBloqueando(eventoId: string): Promise<HechoGuardado | null> {
    const hecho = this.guardados.get(eventoId);
    if (!hecho) return null;
    const { estado, intentos, nombre, fechaDelHecho, errorCodigo = null, aperturaVista } = hecho;
    return { eventoId, estado, intentos, nombre, fechaDelHecho, errorCodigo, aperturaVista };
  }

  async anotar(hecho: HechoPorAnotar): Promise<void> {
    const previo = this.guardados.get(hecho.eventoId);
    this.guardados.set(hecho.eventoId, { ...hecho, intentos: (previo?.intentos ?? 0) + 1 });
  }

  async resolver(hecho: HechoPorAnotar): Promise<void> {
    const previo = this.guardados.get(hecho.eventoId);
    const aperturaVista = hecho.aperturaVista ?? previo?.aperturaVista;
    this.guardados.set(hecho.eventoId, { ...hecho, aperturaVista, intentos: previo?.intentos ?? 1 });
  }

  /** Lo que el contador debe revisar, por evento. */
  readonly avisos = new Map<string, string>();

  async ponerAviso(eventoId: string, aviso: string): Promise<void> {
    this.avisos.set(eventoId, aviso);
  }

  async volverAPendiente(eventoIds: readonly string[]): Promise<void> {
    for (const eventoId of eventoIds) {
      const previo = this.guardados.get(eventoId);
      if (previo)
        this.guardados.set(eventoId, { ...previo, estado: 'pendiente', errorCodigo: null, errorDetalle: null });
    }
  }

  async reabrirLasAnulaciones() {}

  async reabrirLosSinPartida(): Promise<void> {
    for (const [eventoId, hecho] of this.guardados) {
      if (!['anterior_al_inicio', 'sin_partida'].includes(hecho.estado)) continue;
      if (hecho.errorDetalle?.startsWith(RESUELTO_A_MANO)) continue;
      const limpio = { errorCodigo: null, errorDetalle: null, avisoCodigo: null };
      this.guardados.set(eventoId, { ...hecho, ...limpio, estado: 'pendiente' });
    }
  }

  de(eventoId: string) {
    return this.guardados.get(eventoId);
  }
}

/** Los enlaces por rol y llave; sin la llave pedida usa el general. */
export class EnlacesPorRolEnMemoria implements ResolutorDeEnlaces {
  private readonly cuentas = new Map<string, string>();

  enlazar(rol: RolDeCuenta, cuentaId: string, llave: string | null = null): void {
    this.cuentas.set(`${rol}|${llave ?? ''}`, cuentaId);
  }

  quitar(rol: RolDeCuenta, llave: string | null = null): void {
    this.cuentas.delete(`${rol}|${llave ?? ''}`);
  }

  async cuentaDe(rol: RolDeCuenta, llave: string | null): Promise<string | null> {
    return (llave && this.cuentas.get(`${rol}|${llave}`)) || this.cuentas.get(`${rol}|`) || null;
  }
}

export class ProveedoresEnMemoria implements ProveedoresParaPartidas {
  constructor(
    private readonly proveedores: Record<string, DatosDeProveedor>,
    private readonly clientes: Record<string, string> = {},
  ) {}

  async tercerosDeClientes(ids: readonly string[]): Promise<Map<string, string>> {
    return new Map(ids.filter((id) => id in this.clientes).map((id) => [id, this.clientes[id]!]));
  }

  async de(ids: readonly string[]): Promise<Map<string, DatosDeProveedor>> {
    return new Map(ids.filter((id) => id in this.proveedores).map((id) => [id, this.proveedores[id]!]));
  }
}

/** Las partidas vigentes de un origen, entre las que hay en memoria. */
export class OrigenesEnMemoria implements PartidasDeOrigen {
  constructor(private readonly partidas: PartidasEnMemoria) {}

  async vigentesDeVarios(origenes: readonly OrigenDePartida[]): Promise<Partida[]> {
    return (await Promise.all(origenes.map((origen) => this.vigentesDe(origen)))).flat();
  }

  async partidaAnuladaEn(eventoId: string): Promise<Date | null> {
    const anuladas = this.partidas
      .todas()
      .map((partida) => partida.instantanea())
      .flatMap(({ hechoEventoId, anuladaEn }) => (hechoEventoId === eventoId && anuladaEn ? [anuladaEn] : []));
    return anuladas.sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  }

  async vigentesDe(origen: OrigenDePartida): Promise<Partida[]> {
    const todas = this.partidas.todas();
    const reversadas = new Set(todas.flatMap((p) => p.instantanea().reversaDeId?.valor ?? []));
    return todas.filter((partida) => {
      const datos = partida.instantanea();
      return (
        datos.origenModulo === origen.modulo &&
        datos.origenDocumentoId === origen.documentoId &&
        datos.estado === 'contabilizada' &&
        datos.reversaDeId === null &&
        !reversadas.has(datos.id.valor)
      );
    });
  }
}

export class CalendarioEnMemoria implements CalendarioContable {
  constructor(private readonly periodos: PeriodosEnMemoria) {}

  async primerDiaAbierto(fecha: string): Promise<string> {
    return primerDiaAbiertoDesde(fecha, this.periodos.cerrados().meses);
  }

  async ejerciciosCerrados(): Promise<Set<number>> {
    return this.periodos.cerrados().ejercicios;
  }
}

/** El registro de eventos: lo que no tiene hecho resuelto. */
export class EventosEnMemoria implements EventosPorProcesar {
  readonly eventos: EventoParaRegla[] = [];

  constructor(private readonly hechos: HechosEnMemoria) {}

  async pendientes(
    nombres: readonly string[],
    opciones: { limite: number; despuesDe?: number },
  ): Promise<EventoParaRegla[]> {
    return this.sinResolver(nombres)
      .filter((evento) => (evento.numero ?? 0) > (opciones.despuesDe ?? 0))
      .slice(0, opciones.limite);
  }

  async pendientesDeDocumento(nombres: readonly string[], documentoId: string): Promise<EventoParaRegla[]> {
    return this.sinResolver(nombres).filter((evento) => JSON.stringify(evento.datos).includes(documentoId));
  }

  async queMencionan(nombres: readonly string[], documentoId: string): Promise<EventoConEstado[]> {
    return this.conEstado(nombres, (datos) => JSON.stringify(datos).includes(documentoId));
  }

  async deDocumento(nombres: readonly string[], documentoId: string): Promise<EventoConEstado[]> {
    return this.conEstado(nombres, (datos) => LLAVES_DEL_DOCUMENTO.some((llave) => datos[llave] === documentoId));
  }

  async deDocumentos(nombres: readonly string[], documentoIds: readonly string[]): Promise<EventoConEstado[]> {
    return this.conEstado(nombres, (datos) =>
      LLAVES_DEL_DOCUMENTO.some((llave) => documentoIds.includes(datos[llave] as string)),
    );
  }

  async porIds(ids: readonly string[]): Promise<EventoParaRegla[]> {
    return this.eventos
      .map((evento, indice) => ({ ...evento, numero: indice + 1 }))
      .filter((evento) => ids.includes(evento.id));
  }

  async conDato(nombres: readonly string[], dato: { llave: string; valor: string }): Promise<EventoConEstado[]> {
    return this.conEstado(nombres, (datos) => datos[dato.llave] === dato.valor);
  }

  async clasificacionesDeLaLinea(lineaId: string): Promise<EventoParaRegla[]> {
    return this.eventos
      .map((evento, indice) => ({ ...evento, numero: indice + 1 }))
      .filter((evento) => (EVENTOS_DE_CLASIFICACION as readonly string[]).includes(evento.nombre))
      .filter((evento) => clasificacionesDelEvento(evento).some((una) => una.lineaId === lineaId));
  }

  private conEstado(
    nombres: readonly string[],
    cumple: (datos: Record<string, unknown>) => boolean,
  ): EventoConEstado[] {
    return this.eventos
      .map((evento, indice) => ({ ...evento, numero: indice + 1 }))
      .filter((evento) => nombres.includes(evento.nombre) && cumple(evento.datos as Record<string, unknown>))
      .map((evento) => {
        const hecho = this.hechos.de(evento.id);
        const resueltoAMano = hecho?.errorDetalle?.startsWith(RESUELTO_A_MANO) ?? false;
        return { evento, estado: hecho?.estado ?? null, errorCodigo: hecho?.errorCodigo ?? null, resueltoAMano };
      });
  }

  private sinResolver(nombres: readonly string[]): EventoParaRegla[] {
    return this.eventos
      .map((evento, indice) => ({ ...evento, numero: indice + 1 }))
      .filter((evento) => nombres.includes(evento.nombre))
      .filter((evento) => {
        const hecho = this.hechos.de(evento.id);
        return !hecho || hecho.estado === 'pendiente' || hecho.estado === 'con_error';
      });
  }
}

/** Las llaves que ofrecen los módulos, las que la prueba ponga por rol. */
export class LlavesDeEnlaceEnMemoria implements LlavesDeEnlaceDeLosModulos {
  readonly porRol = new Map<RolDeCuenta, LlaveDeEnlace[]>();

  async de(_operador: Operador, rol: RolDeCuenta): Promise<LlaveDeEnlace[]> {
    return this.porRol.get(rol) ?? [];
  }
}
