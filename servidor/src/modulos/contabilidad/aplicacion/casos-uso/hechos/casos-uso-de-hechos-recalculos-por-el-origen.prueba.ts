/** CT-ORI-m, H11: un recálculo corrige la cuenta que de verdad cargó la salida o el reparto. */
import { beforeEach, describe, expect, it } from 'vitest';
import { ProcesarEventos } from './procesar-eventos.js';
import {
  armarEscenarioDeInventarios,
  deInventarios,
  renglon,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';
import { eventoRegistrado, operador } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;
let c1: string;

beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
  c1 = e.cuentasDeHechos.gasto.id;
});

const cuentaDe = async (codigo: string, tipo: 'balance' | 'resultados') => {
  const deResultados = { tipo, claseDeFlujo: 'operacion', naturaleza: 'deudora', rubro: 'otros_gastos' } as const;
  const cambios = tipo === 'resultados' ? deResultados : {};
  return (await e.crearDetalle({ codigo, nombre: `Otra ${codigo}`, ...cambios })).id;
};

const DESTINO = {
  ...{ destino: 'consumo_interno', conceptoDeGastoId: 'concepto-1', localidadId: null, departamentoId: null },
  ...{ activoFijoId: null },
};

const consumo = (documentoId = 'salida-1', fecha = '2026-03-12') =>
  deInventarios('salida_registrada', { documentoId, fecha, ...DESTINO, renglones: [renglon()] });

const salidaEnEvento = (documentoId: string, fecha: string) => ({
  ...{ movimientoId: 'mov-salida', documentoId, clase: 'salida_por_consumo', fecha, ...DESTINO },
  ...{ tipoDeInventario: 'mercaderia', causa: null, conSoporte: null, moduloDeOrigen: null },
});

const recalculo = (diferenciaCentavos: number, fecha = '2026-03-20', documentoId = 'salida-1') =>
  deInventarios('costo_recalculado', {
    ...{ documentoId: 'causa-1', fecha, causa: 'costo_adicional', repartos: [] },
    diferencias: [{ ...salidaEnEvento(documentoId, fecha), diferenciaCentavos, residuoCentavos: 0 }],
  });

const flete = (montoCentavos: number) => fleteDe({ ...salidaEnEvento('salida-1', '2026-03-12'), montoCentavos });

const fleteDe = (porSalida: { montoCentavos: number; [campo: string]: unknown }, fecha = '2026-03-25') =>
  deInventarios('costo_ajustado', {
    ...{ documentoId: 'flete-1', clase: 'costo_adicional', fecha, documentoDeCompraId: null, moduloDeOrigen: null },
    renglones: [renglon({ lineaEnPuente: true })],
    repartos: [
      {
        ...{ movimientoDeEntradaId: 'entrada-1', tipoDeInventario: 'mercaderia' },
        ...{ absorbidoCentavos: 0, aResultadosCentavos: porSalida.montoCentavos },
        porSalida: [porSalida],
      },
    ],
  });

const insumoRecalculado = (diferenciaCentavos: number) =>
  eventoRegistrado(
    'cultivos.insumos_recalculados',
    {
      ...{ empresaId: 'e', fecha: '2026-03-28' },
      renglones: [
        {
          ...{ aplicacionId: 'aplicacion-1', fecha: '2026-03-28', localidadId: 'loc-1', cicloId: 'ciclo-1' },
          ...{ cultivoId: 'maiz', claseDeCiclo: 'anual', aBolsa: false, tratamiento: 'en_proceso' },
          ...{ contrapartida: 'variacion', documentoDeCostoId: 'flete-1', diferenciaCentavos },
          tipoDeInventario: 'mercaderia',
        },
      ],
    },
    2,
  );

const enlazarGasto = (cuentaId: string) => e.enlaces.enlazar('gasto_por_concepto', cuentaId, 'concepto-1');

describe('H11: el recálculo y el enlace que cambió', () => {
  it.each([
    ['de menos', -20_000, 80_000],
    ['de más', 20_000, 120_000],
  ])('%s: va a la cuenta que cargó la salida', async (_, diferencia, queda) => {
    await e.avisar(consumo());
    const c2 = await cuentaDe('2.6', 'resultados');
    enlazarGasto(c2);

    await e.avisar(recalculo(diferencia));

    expect(saldoDe(e, c1)).toBe(queda);
    expect(saldoDe(e, c2)).toBe(0);
  });

  it('en la opción «costo de ventas», el flete ya salido se rebaja de donde quedó', async () => {
    e.dependencias.politicas.ajusteDeLoSalido = async () => 'costo_de_ventas';
    await e.avisar(consumo(), flete(10_000));
    const cv2 = await cuentaDe('2.7', 'resultados');
    e.enlaces.enlazar('costo_de_ventas', cv2);

    const rebaja = deInventarios('costo_recalculado', {
      ...{ documentoId: 'causa-2', fecha: '2026-03-28', causa: 'anulacion', diferencias: [] },
      repartos: [
        {
          ...{ documentoId: 'flete-1', movimientoDeEntradaId: 'entrada-1', fecha: '2026-03-28' },
          ...{
            diferenciaAbsorbidoCentavos: 4_000,
            diferenciaAResultadosCentavos: -4_000,
            tipoDeInventario: 'mercaderia',
          },
          porSalida: [{ ...salidaEnEvento('salida-1', '2026-03-12'), montoCentavos: -4_000 }],
        },
      ],
    });
    await e.avisar(rebaja);

    expect(e.saldo('costo_de_ventas')).toBe(6_000);
    expect(saldoDe(e, cv2)).toBe(0);
  });

  it('un flete sobre una salida del mismo año busca primero la salida', async () => {
    await e.avisar(consumo());
    const c2 = await cuentaDe('2.6', 'resultados');
    enlazarGasto(c2);

    await e.avisar(flete(10_000));

    expect(saldoDe(e, c1)).toBe(110_000);
    expect(saldoDe(e, c2)).toBe(0);
  });

  it('dos recálculos en el año siguiente con el enlace cambiado entre ellos quedan en cero', async () => {
    await e.avisar(consumo());
    const c2 = await cuentaDe('2.6', 'resultados');
    enlazarGasto(c2);
    await e.avisar(recalculo(20_000, '2027-02-01'));
    const c3 = await cuentaDe('2.8', 'resultados');
    enlazarGasto(c3);

    await e.avisar(recalculo(-20_000, '2027-02-10'));

    expect([saldoDe(e, c2), saldoDe(e, c3)]).toEqual([0, 0]);
  });

  it('salida de un año anterior en balance y enlace de hoy de resultados: se corrige la de balance', async () => {
    const b1 = await cuentaDe('1.9', 'balance');
    enlazarGasto(b1);
    await e.avisar(consumo('salida-1', '2026-12-01'));
    const c2 = await cuentaDe('2.6', 'resultados');
    enlazarGasto(c2);

    await e.avisar(recalculo(-20_000, '2027-02-01'));

    expect(saldoDe(e, b1)).toBe(80_000);
    expect(saldoDe(e, c2)).toBe(0);
  });

  it('con diciembre reabierto y la salida en enero, el recálculo queda en enero', async () => {
    e.periodos.poner(2026, 12, 'cerrado');
    await e.avisar(consumo('salida-1', '2026-12-28'));
    e.periodos.poner(2026, 12, 'abierto');

    await e.avisar(recalculo(-20_000, '2026-12-29'));

    expect(saldoDe(e, c1, 2026)).toBe(0);
    expect(saldoDe(e, c1, 2027)).toBe(80_000);
  });

  it('lo que Cultivos saca de variación sale de la cuenta que cargó Inventarios', async () => {
    const [v1, v2] = [await cuentaDe('2.6', 'resultados'), await cuentaDe('2.7', 'resultados')];
    const enProceso = await cuentaDe('1.9', 'balance');
    e.enlaces.enlazar('variacion_de_produccion_agricola', v1);
    e.enlaces.enlazar('cultivos_en_proceso', enProceso, 'maiz');
    const salida = salidaEnEvento('salida-1', '2026-03-12');
    const deCultivos = { ...salida, clase: 'salida_a_produccion', destino: 'otro_modulo', moduloDeOrigen: 'cultivos' };
    await e.avisar(consumo(), fleteDe({ ...deCultivos, montoCentavos: 10_000 }));
    expect(saldoDe(e, v1)).toBe(10_000);
    e.enlaces.enlazar('variacion_de_produccion_agricola', v2);

    await e.avisar(insumoRecalculado(10_000));

    expect([saldoDe(e, v1), saldoDe(e, v2), saldoDe(e, enProceso)]).toEqual([0, 0, 10_000]);
  });

  it('el mismo proceso usa el enlace de cada momento: no se queda con uno que ya cambió', async () => {
    // Como en el servidor: un solo procesador atiende todos los eventos, de todas las empresas.
    const procesador = new ProcesarEventos(e.dependencias);
    const avisar = async (evento: ReturnType<typeof recalculo>) => {
      e.pendientes.eventos.push(evento);
      await procesador.ejecutar(operador, [evento]);
    };
    const b1 = await cuentaDe('1.9', 'balance');
    enlazarGasto(b1);
    await e.avisar(consumo('salida-1', '2026-12-01'));
    enlazarGasto(await cuentaDe('2.6', 'resultados'));
    await avisar(recalculo(-20_000, '2027-02-01'));
    const b2 = await cuentaDe('1.8', 'balance');
    enlazarGasto(b2);

    await avisar(recalculo(-10_000, '2027-02-10'));

    expect([saldoDe(e, b1), saldoDe(e, b2)]).toEqual([80_000, -10_000]);
  });
});
