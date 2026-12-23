import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import { armarEscenarioDeApertura } from '../../../pruebas/escenario-de-apertura.soporte.js';
import { datosDeFactura, eventoRegistrado, operador } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { notaAplicada, notaQuitada, notaSinMarca } from '../../../pruebas/escenario-de-salidas-de-la-puente.soporte.js';

/** CT-ORI-g: al rearmar, lo que la apertura ya trae no se cuenta dos veces. */
let e: Awaited<ReturnType<typeof armarEscenarioDeApertura>>;

afterEach(() => vi.useRealTimers());

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
  e = await armarEscenarioDeApertura();
  for (const rol of ['puente_compras_de_activos', 'apertura_por_regularizar'] as const) {
    const cuenta = await e.crearDetalle({ codigo: rol === 'puente_compras_de_activos' ? '1.7' : '1.8', nombre: rol });
    e.enlaces.enlazar(rol, cuenta.id);
  }
});

let numero = 0;
const avisar = (...eventos: EventoRegistrado[]) =>
  e.avisar(...eventos.map((evento) => Object.assign(evento, { numero: ++numero })));

/** Una factura de activo fijo registrada antes del inicio (la recoge la apertura) o después. */
const factura = (fecha: string) => {
  const datos = datosDeFactura({
    fechaEmision: fecha,
    fechaDeEfecto: fecha,
    periodoDelLibro: `${fecha.slice(0, 7)}-01`,
  });
  const lineas = [{ ...datos.lineas[0]!, id: 'linea-1', esActivoFijo: true }];
  return eventoRegistrado('libro-de-compras.documento_registrado', { ...datos, tieneActivoFijo: true, lineas }, 3);
};

const descarte = (fecha: string) =>
  eventoRegistrado('activos-fijos.linea_descartada', {
    ...{ documentoId: 'doc-1', lineaId: 'linea-1', conceptoDeCompraId: 'concepto-1', esNotaDeCredito: false },
    ...{ enPuente: true, costoCentavos: 100_000, ivaNoAcreditableCentavos: 0, emisionDeLaFacturaAfectada: null },
    empresaId: operador.empresaId,
    descarteId: 'descarte-1',
    fecha,
    causa: 'gasto',
    conceptoDeGastoId: 'concepto-1',
    descartadaEn: null,
  });

/** El evento ocurrió con las aperturas ya armadas (y antes del rearme). */
const despuesDeArmar = (evento: EventoRegistrado) =>
  Object.assign(evento, { ocurridoEn: new Date('2026-06-02T12:00:00Z') });

const vigentesDelDescarte = (eventoId: string) =>
  e.partidasAutomaticas().filter((partida) => {
    const { hechoEventoId, estado } = partida.instantanea();
    return hechoEventoId === eventoId && estado === 'contabilizada';
  });

const rearmar = async () => {
  await e.cancelar.ejecutar(operador, { inicio: await e.inicio(), motivo: 'Se cambió la fecha del inicio' });
  vi.setSystemTime(new Date('2026-06-03T12:00:00Z'));
  await e.armar.ejecutar(operador, await e.inicio());
};

describe('el rearme de la apertura con salidas de la puente', () => {
  it('de una compra recogida descartada después de armar: la apertura ya no la trae y la partida se anula', async () => {
    await avisar(factura('2025-11-10'));
    await e.armar.ejecutar(operador, await e.inicio());
    const salida = despuesDeArmar(descarte((await e.inicio()).fecha));
    await avisar(salida);
    expect(vigentesDelDescarte(salida.id)).toHaveLength(1);

    await rearmar();

    expect(vigentesDelDescarte(salida.id)).toHaveLength(0);
    expect(e.hechos.de(salida.id)!.estado).toBe('anterior_al_inicio');
  });

  it('de una compra registrada tarde y luego descartada: se anulan las dos', async () => {
    await e.armar.ejecutar(operador, await e.inicio());
    const compra = factura('2025-11-10');
    const salida = despuesDeArmar(descarte((await e.inicio()).fecha));
    await avisar(compra, salida);

    await rearmar();

    expect(vigentesDelDescarte(compra.id)).toHaveLength(0);
    expect(vigentesDelDescarte(salida.id)).toHaveLength(0);
  });

  it('de una compra con partida propia no se toca', async () => {
    const inicio = (await e.inicio()).fecha;
    await e.armar.ejecutar(operador, await e.inicio());
    const salida = descarte(inicio);
    await avisar(factura(inicio), salida);

    await rearmar();

    expect(vigentesDelDescarte(salida.id)).toHaveLength(1);
    expect(e.hechos.de(salida.id)!.estado).toBe('contabilizado');
  });
});

describe('el rearme con una nota sin marca aplicada y quitada', () => {
  it('aplicada tarde, al rearmar queda antes del inicio y la vuelta se rehace contra la transitoria', async () => {
    const activo = (await e.crearDetalle({ codigo: '1.2', nombre: 'Vehículos' })).id;
    e.enlaces.enlazar('activo_fijo', activo, 'clase-1');
    await avisar(notaSinMarca('2025-11-12'));
    await e.armar.ejecutar(operador, await e.inicio());
    const aplicada = despuesDeArmar(notaAplicada({ fecha: '2025-12-15' }));
    await avisar(aplicada, despuesDeArmar(notaQuitada({ fecha: '2026-02-10' })));

    await rearmar();

    expect(e.hechos.de(aplicada.id)!.estado).toBe('anterior_al_inicio');
    const cuentas = await Promise.all(
      (['puente_compras_de_activos', 'apertura_por_regularizar'] as const).map((rol) => e.enlaces.cuentaDe(rol, null)),
    );
    expect([activo, ...cuentas].map((cuenta) => saldoVigente(cuenta!))).toEqual([100_000, 0, -100_000]);
  });
});

/** Debe menos Haber de la cuenta en las partidas automáticas que siguen contabilizadas. */
const saldoVigente = (cuentaId: string) =>
  e
    .partidasAutomaticas()
    .filter((partida) => partida.instantanea().estado === 'contabilizada')
    .flatMap((partida) => partida.instantanea().lineas)
    .filter((linea) => linea.cuentaId === cuentaId)
    .reduce((suma, linea) => suma + linea.debe - linea.haber, 0);
