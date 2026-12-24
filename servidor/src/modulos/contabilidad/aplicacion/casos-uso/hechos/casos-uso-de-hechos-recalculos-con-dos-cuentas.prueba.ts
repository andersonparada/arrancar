/** CT-ORI-n: el orden de búsqueda de H11, lo ya usado por documento y sus casos con dos cuentas. */
import { beforeEach, describe, expect, it } from 'vitest';
import { consumo, fleteDe, salidaEnEvento } from '../../../pruebas/eventos-de-recalculo.soporte.js';
import {
  armarEscenarioDeInventarios,
  deInventarios,
  renglon,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;
let c1: string;

beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
  c1 = e.cuentasDeHechos.gasto.id;
});

const cuentaDe = async (codigo: string) =>
  (
    await e.crearDetalle({
      ...{ codigo, nombre: `Otra ${codigo}`, tipo: 'resultados', rubro: 'otros_gastos' },
      ...{ claseDeFlujo: 'operacion', naturaleza: 'deudora' },
    })
  ).id;

const enlazarGasto = (cuentaId: string) => e.enlaces.enlazar('gasto_por_concepto', cuentaId, 'concepto-1');

const faltanteSinSoporte = () =>
  deInventarios('ajuste_aprobado', {
    ...{ documentoId: 'ajuste-1', fecha: '2026-03-12', numeroDeAjuste: 1 },
    renglones: [renglon({ causa: 'faltante', conSoporte: false, destinoOriginal: null })],
  });

const soporteCompletado = () =>
  eventoRegistrado('inventarios.soporte_de_faltante_completado', {
    ...{ empresaId: 'e', ajusteId: 'a', documentoId: 'ajuste-1', movimientoId: 'm', tipoDeInventario: 'mercaderia' },
    ...{ fecha: '2026-03-15', fechaDelFaltante: '2026-03-12', costoCentavos: 100_000 },
  });

/** La salida por faltante, ya con su soporte, como la mandan el flete y el recálculo. */
const delFaltante = (montoCentavos: number) => ({
  ...salidaEnEvento('ajuste-1', '2026-03-12'),
  ...{ clase: 'ajuste', causa: 'faltante', conSoporte: true, destino: null, conceptoDeGastoId: null, montoCentavos },
});

const rebajaDelReparto = (montoCentavos: number) =>
  deInventarios('costo_recalculado', {
    ...{ documentoId: 'causa-2', fecha: '2026-03-28', causa: 'anulacion', diferencias: [] },
    repartos: [
      {
        ...{ documentoId: 'flete-1', movimientoDeEntradaId: 'entrada-1', fecha: '2026-03-28' },
        ...{ diferenciaAbsorbidoCentavos: -montoCentavos, diferenciaAResultadosCentavos: montoCentavos },
        ...{ tipoDeInventario: 'mercaderia', porSalida: [delFaltante(montoCentavos)] },
      },
    ],
  });

describe('H11: primero la línea igual, en la salida y en el reparto; después el punto 5', () => {
  it('lo que el reparto cargó con esa función se corrige ahí, no en lo que la salida tiene con otra', async () => {
    const [a, c2] = [await cuentaDe('2.6'), await cuentaDe('2.7')];
    const enlazar = (llave: string, cuentaId: string) => e.enlaces.enlazar('faltantes_de_inventario', cuentaId, llave);
    enlazar('sin_soporte', a);
    enlazar('con_soporte', a);
    await e.avisar(faltanteSinSoporte(), soporteCompletado());
    enlazar('con_soporte', c2);
    await e.avisar(fleteDe(delFaltante(10_000)));
    expect([saldoDe(e, a), saldoDe(e, c2)]).toEqual([100_000, 10_000]);

    await e.avisar(rebajaDelReparto(-4_000));

    expect([saldoDe(e, a), saldoDe(e, c2)]).toEqual([100_000, 6_000]);
  });
});

describe('H11: lo ya usado se lleva por documento y cuenta', () => {
  it('lo que rebajó una salida no le quita saldo a la otra en la misma cuenta', async () => {
    await e.avisar(consumo('salida-1'), consumo('salida-2'));
    const c2 = await cuentaDe('2.6');
    enlazarGasto(c2);
    await e.avisar(consumo('salida-2'));
    const porSalida = ['salida-1', 'salida-2'].map((documentoId) => ({
      ...salidaEnEvento(documentoId, '2026-03-12'),
      montoCentavos: -100_000,
    }));
    const rebaja = deInventarios('costo_recalculado', {
      ...{ documentoId: 'causa-2', fecha: '2026-03-28', causa: 'anulacion', diferencias: [] },
      repartos: [
        {
          ...{ documentoId: 'flete-1', movimientoDeEntradaId: 'entrada-1', fecha: '2026-03-28', porSalida },
          ...{ diferenciaAbsorbidoCentavos: 200_000, diferenciaAResultadosCentavos: -200_000 },
          tipoDeInventario: 'mercaderia',
        },
      ],
    });

    await e.avisar(rebaja);

    expect([saldoDe(e, c1), saldoDe(e, c2)]).toEqual([0, 100_000]);
  });
});

describe('H11 con salidas en cuentas distintas y con H4', () => {
  it('un reparto con salidas de dos documentos rebaja cada una de la cuenta que la cargó', async () => {
    await e.avisar(consumo('salida-1'));
    const c2 = await cuentaDe('2.6');
    enlazarGasto(c2);
    await e.avisar(consumo('salida-2'));
    const porSalida = ['salida-1', 'salida-2'].map((documentoId) => ({
      ...salidaEnEvento(documentoId, '2026-03-12'),
      montoCentavos: -40_000,
    }));
    const rebaja = deInventarios('costo_recalculado', {
      ...{ documentoId: 'causa-2', fecha: '2026-03-28', causa: 'anulacion', diferencias: [] },
      repartos: [
        {
          ...{ documentoId: 'flete-1', movimientoDeEntradaId: 'entrada-1', fecha: '2026-03-28', porSalida },
          ...{ diferenciaAbsorbidoCentavos: 80_000, diferenciaAResultadosCentavos: -80_000 },
          tipoDeInventario: 'mercaderia',
        },
      ],
    });

    await e.avisar(rebaja);

    expect([saldoDe(e, c1), saldoDe(e, c2)]).toEqual([60_000, 60_000]);
  });

  it('un recálculo entre el cambio de enlace y el soporte cae donde está el faltante y todo queda en cero', async () => {
    const [sin, nueva, con] = await Promise.all(['2.6', '2.7', '2.8'].map((codigo) => cuentaDe(codigo)));
    const enlazar = (llave: string, cuentaId: string) => e.enlaces.enlazar('faltantes_de_inventario', cuentaId, llave);
    enlazar('sin_soporte', sin!);
    await e.avisar(faltanteSinSoporte());
    enlazar('sin_soporte', nueva!);
    enlazar('con_soporte', con!);
    const delSinSoporte = { ...delFaltante(0), conSoporte: false };
    await e.avisar(
      deInventarios('costo_recalculado', {
        ...{ documentoId: 'causa-1', fecha: '2026-03-13', causa: 'costo_adicional', repartos: [] },
        diferencias: [{ ...delSinSoporte, diferenciaCentavos: -20_000, residuoCentavos: 0 }],
      }),
    );
    const soporte = soporteCompletado();
    Object.assign(soporte.datos, { costoCentavos: 80_000 });

    await e.avisar(soporte);

    expect([saldoDe(e, sin!), saldoDe(e, nueva!), saldoDe(e, con!)]).toEqual([0, 0, 80_000]);
  });
});
