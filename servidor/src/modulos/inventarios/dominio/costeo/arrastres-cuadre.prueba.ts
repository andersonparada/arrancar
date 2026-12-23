/**
 * La comprobación de §CT-INV-b.6 con el motor de verdad: lo que se asienta por tipo de inventario (cada movimiento a la
 * cuenta de su propio tipo, más los arrastres) es el valor del kardex por tipo en cada fecha de corte.
 */
import { describe, expect, it } from 'vitest';
import { arrastresDelRecorrido } from './arrastres.js';
import { cambiosDelRecorrido } from './cambios-del-recorrido.js';
import { aMovimientosDeCosto, type MovimientoDelKardex } from './movimientos-del-kardex.js';
import { ordenarKardex } from './orden.js';
import { recalcularPorTramos } from './tramos-de-metodo.js';
import type { MetodoDeCosteo, ResultadoDeMovimiento } from './tipos.js';

type Tipo = 'mercaderia' | 'suministros';
type Libro = Map<string, bigint>;

/** Números al azar repetibles (generador congruencial). */
function azar(semilla: number) {
  let estado = semilla;
  return (tope: number) => {
    estado = (estado * 48_271) % 2_147_483_647;
    return estado % tope;
  };
}

const sumar = (libro: Libro, { fecha, tipo }: { fecha: string; tipo: string }, monto: bigint) =>
  libro.set(`${fecha}|${tipo}`, (libro.get(`${fecha}|${tipo}`) ?? 0n) + monto);

/** Cuánto aporta cada movimiento al valor de la existencia, en el orden del kardex. */
function aportes(guardados: readonly MovimientoDelKardex[], resultados: readonly ResultadoDeMovimiento[]) {
  const porId = new Map(guardados.map((m) => [m.id, m]));
  let previo = 0n;
  return new Map(
    resultados.map((r) => {
      const aporte = r.saldoValor - previo;
      previo = r.saldoValor;
      return [r.id, { movimiento: porId.get(r.id)!, aporte }];
    }),
  );
}

const enOrden = (guardados: readonly MovimientoDelKardex[]) =>
  ordenarKardex(aMovimientosDeCosto(guardados)).map(
    ({ id }) => ({ id, saldoValor: guardados.find((m) => m.id === id)!.saldoValor }) as ResultadoDeMovimiento,
  );

class Kardex {
  guardados: MovimientoDelKardex[] = [];
  readonly libro: Libro = new Map();
  private secuencia = 0;

  constructor(private readonly metodo: MetodoDeCosteo) {}

  nuevo(datos: Partial<MovimientoDelKardex>): MovimientoDelKardex {
    this.secuencia += 1;
    const base = { id: `m${this.secuencia}`, secuencia: this.secuencia, costoTotal: 0n, costoUnitario: 0n };
    const saldos = { saldoCantidad: 0n, saldoValor: 0n, montoAResultados: 0n, costoDelMetodo: false };
    return { ...base, ...saldos, documentoId: 'd', articuloId: 'a', ...datos } as MovimientoDelKardex;
  }

  /** Aplica la operación como lo hace el recalculador; falso si el motor la rechaza. */
  operar(agregados: MovimientoDelKardex[], quitados: MovimientoDelKardex[]): boolean {
    const vigentes = [...this.guardados.filter((m) => !quitados.includes(m)), ...agregados];
    let resultados: readonly ResultadoDeMovimiento[];
    try {
      const tramos = [{ desde: '0000-01-01', metodo: this.metodo }];
      resultados = recalcularPorTramos(aMovimientosDeCosto(vigentes), tramos).resultados;
    } catch {
      return false;
    }
    if (resultados.some((r) => r.saldoCantidad < 0n)) return false;
    const nuevos = new Set(agregados.map((m) => m.id));
    this.asentar({ vigentes, resultados, quitados, nuevos });
    const cambios = new Map(cambiosDelRecorrido(vigentes, resultados).map((c) => [c.id, c]));
    this.guardados = vigentes.map((m) => ({ ...m, ...cambios.get(m.id) }));
    return true;
  }

  private asentar(datos: {
    vigentes: MovimientoDelKardex[];
    resultados: readonly ResultadoDeMovimiento[];
    quitados: MovimientoDelKardex[];
    nuevos: ReadonlySet<string>;
  }): void {
    const { vigentes, resultados, quitados, nuevos } = datos;
    const antes = aportes(this.guardados, enOrden(this.guardados));
    const despues = aportes(vigentes, resultados);
    for (const [id, { movimiento, aporte }] of despues) {
      const previo = antes.get(id)?.aporte ?? 0n;
      sumar(this.libro, { fecha: movimiento.fecha, tipo: movimiento.tipoDeInventario! }, aporte - previo);
    }
    for (const m of quitados)
      sumar(this.libro, { fecha: m.fecha, tipo: m.tipoDeInventario! }, -antes.get(m.id)!.aporte);
    for (const a of arrastresDelRecorrido({ guardados: vigentes, resultados, nuevos, quitados })) {
      sumar(this.libro, { fecha: a.fecha, tipo: a.aTipo }, BigInt(a.diferenciaCentavos));
      sumar(this.libro, { fecha: a.fecha, tipo: a.deTipo }, -BigInt(a.diferenciaCentavos));
    }
  }

  /** El saldo contable de cada tipo y el del kardex, al corte de cada día. */
  cuadre(dia: number): { contable: bigint[]; kardex: bigint[] } {
    const fecha = `2026-03-0${dia}`;
    const tipos: Tipo[] = ['mercaderia', 'suministros'];
    const ultimo = enOrden(this.guardados.filter((m) => m.fecha <= fecha)).at(-1);
    const tipoDelUltimo = this.guardados.find((m) => m.id === ultimo?.id)?.tipoDeInventario;
    const contable = tipos.map((tipo) =>
      [...this.libro]
        .filter(([clave]) => clave.endsWith(`|${tipo}`) && clave.slice(0, 10) <= fecha)
        .reduce((suma, [, monto]) => suma + monto, 0n),
    );
    return { contable, kardex: tipos.map((tipo) => (tipo === tipoDelUltimo ? ultimo!.saldoValor : 0n)) };
  }
}

interface Ensayo {
  kardex: Kardex;
  al: (tope: number) => number;
  fecha: string;
  comun: { fecha: string; tipoDeInventario: Tipo };
}

const elegir = <T>(lista: readonly T[], al: (tope: number) => number): T | undefined => lista[al(lista.length)];

const agregar = ({ kardex, comun }: Ensayo, datos: Partial<MovimientoDelKardex>) =>
  kardex.operar([kardex.nuevo({ ...comun, ...datos })], []);

function entrar(ensayo: Ensayo): void {
  const cantidad = BigInt(1 + ensayo.al(9)) * 10_000n;
  agregar(ensayo, { tipo: 'entrada', cantidad, costoTotal: BigInt(100 + ensayo.al(9_000)) });
}

function sacar(ensayo: Ensayo): void {
  const cantidad = -BigInt(1 + ensayo.al(9)) * 10_000n;
  agregar(ensayo, { tipo: 'salida', cantidad, costoDelMetodo: true });
}

/** Un flete o una rebaja sobre una entrada anterior. */
function repartir(ensayo: Ensayo): void {
  const { kardex, al, fecha } = ensayo;
  const entradas = kardex.guardados.filter((m) => m.tipo === 'entrada' && !m.movimientoDeOrigenId && m.fecha <= fecha);
  const entrada = elegir(entradas, al);
  if (!entrada) return;
  const parteDeReparto = BigInt(al(2_000) - 500) || 1n;
  agregar(ensayo, { tipo: 'valor', cantidad: 0n, movimientoDeOrigenId: entrada.id, parteDeReparto });
}

function devolver(ensayo: Ensayo): void {
  const { kardex, al, fecha } = ensayo;
  const salida = elegir(
    kardex.guardados.filter((m) => m.tipo === 'salida' && m.fecha <= fecha),
    al,
  );
  if (!salida || kardex.guardados.some((m) => m.movimientoDeOrigenId === salida.id)) return;
  const devuelta = { movimientoDeOrigenId: salida.id, costoDelMetodo: true, cantidad: -salida.cantidad };
  agregar(ensayo, { tipo: 'entrada', ...devuelta });
}

function anular({ kardex, al }: Ensayo): void {
  const libres = kardex.guardados.filter((m) => !kardex.guardados.some((o) => o.movimientoDeOrigenId === m.id));
  const anulable = elegir(libres, al);
  if (anulable) kardex.operar([], [anulable]);
}

const OPERACIONES = [entrar, sacar, sacar, repartir, devolver, anular];

/** Una historia entera; devuelve el primer corte que no cuadre. */
function historia(metodo: MetodoDeCosteo, semilla: number): string | null {
  const al = azar(semilla);
  const kardex = new Kardex(metodo);
  let tipo: Tipo = 'mercaderia';
  for (let paso = 0; paso < 25; paso += 1) {
    if (al(5) === 0) tipo = tipo === 'mercaderia' ? 'suministros' : 'mercaderia';
    const fecha = `2026-03-0${1 + al(4)}`;
    elegir(OPERACIONES, al)!({ kardex, al, fecha, comun: { fecha, tipoDeInventario: tipo } });
    const fallo = primerDescuadre(kardex);
    if (fallo) return `semilla ${semilla}, paso ${paso}, ${fallo}`;
  }
  return null;
}

function primerDescuadre(kardex: Kardex): string | null {
  for (let dia = 1; dia <= 4; dia += 1) {
    const { contable, kardex: real } = kardex.cuadre(dia);
    if (String(contable) !== String(real)) return `día ${dia}: ${contable} contra ${real}`;
  }
  return null;
}

describe.each(['promedio_ponderado', 'peps'] as const)('kardex contra lo asentado por tipo (%s)', (metodo) => {
  it('cuadra en cada corte con operaciones al azar, varias por día y con cambios de tipo', () => {
    const semillas = Array.from({ length: 300 }, (_, i) => i + 1);

    const fallos = semillas.flatMap((semilla) => historia(metodo, semilla) ?? []);

    expect(fallos.slice(0, 3)).toEqual([]);
  });
});
