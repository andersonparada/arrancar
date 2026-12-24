import { beforeEach, describe, expect, it } from 'vitest';
import { AperturaDeModuloApagado, InicioInvalido } from '../../../dominio/errores.js';
import {
  armarEscenarioDeApertura,
  operador,
  saldosDeBancos,
  saldosDeCuentasPorPagar,
} from '../../../pruebas/escenario-de-apertura.soporte.js';
import type { RegistradaTarde } from '../../puertos/puertos-de-apertura.js';
import { aperturasQueNoSeArmaran, exigirModulosActivos, perdidasDeModulosApagados } from './modulos-apagados.js';
import type { DatosDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeApertura>>;
let e: Escenario;

beforeEach(async () => {
  e = await armarEscenarioDeApertura();
  e.saldos.respuestas = [
    { modulo: 'bancos', saldos: saldosDeBancos() },
    { modulo: 'cuentas-por-pagar', saldos: saldosDeCuentasPorPagar() },
  ];
  await e.alCerrar.ejecutar(operador, { fechaDeInicio: '2026-01-01' });
});

const apagar = (...claves: string[]) => {
  for (const clave of claves) e.modulosApagados.apagados.set(clave, clave === 'bancos' ? 'Bancos' : 'Libro');
};

describe('cancelar la apertura con un módulo apagado', () => {
  it('se rechaza antes de anular ninguna', async () => {
    apagar('bancos');

    await expect(e.alReabrir.ejecutar(operador)).rejects.toThrow(AperturaDeModuloApagado);
    expect(e.aperturasDeModulos().map((p) => p.instantanea().estado)).toEqual(['contabilizada', 'contabilizada']);
  });

  it('cuenta también el módulo que solo tiene un registro tardío', async () => {
    apagar('caja-chica');
    const tardias = [{ moduloQueInforma: 'caja-chica' }] as RegistradaTarde[];

    await expect(
      exigirModulosActivos({ modulosApagados: e.modulosApagados }, operador, { vigentes: [], tardias }),
    ).rejects.toThrow(AperturaDeModuloApagado);
  });

  it('cuenta también el que informa una compra que se anuló sin dejar partida', async () => {
    apagar('caja-chica');
    e.apertura.anuladas.push({
      alta: {
        eventoId: 'alta',
        nombre: 'libro-de-compras.documento_registrado',
        fechaDelHecho: '2025-12-10',
        estado: 'anterior_al_inicio',
      },
      anulacionEventoId: 'anulacion',
      moduloQueInforma: 'caja-chica',
    });

    await expect(e.alReabrir.ejecutar(operador)).rejects.toThrow(AperturaDeModuloApagado);
    expect(e.hechos.de('alta')).toBeUndefined();
  });

  it('un módulo apagado sin saldos en la apertura no estorba', async () => {
    apagar('planilla');

    await e.alReabrir.ejecutar(operador);

    expect(
      await aperturasQueNoSeArmaran({ modulosApagados: e.modulosApagados, apertura: e.apertura }, operador),
    ).toEqual([]);
  });

  it('después de cancelada, nombra el módulo apagado que no se volverá a armar', async () => {
    await e.alReabrir.ejecutar(operador);
    apagar('bancos');

    const perdidas = await aperturasQueNoSeArmaran(
      { modulosApagados: e.modulosApagados, apertura: e.apertura },
      operador,
    );

    expect(perdidas).toEqual([{ modulo: 'bancos', nombreDelModulo: 'Bancos' }]);
  });
});

describe('lo registrado tarde de un módulo apagado, ya cancelada la apertura', () => {
  const linea = (cambios: Record<string, unknown>) => ({
    totalCentavos: 112_000,
    ivaCentavos: 12_000,
    ivaNoAcreditableCentavos: 0,
    esActivoFijo: false,
    conceptoId: 'c1',
    ...cambios,
  });
  const compra = (lineas: unknown[], tipo = 'factura') => ({ tipo, lineas }) as unknown as DatosDeDocumentoRegistrado;
  const tardia = (datos: DatosDeDocumentoRegistrado | null, moduloQueInforma = 'cuentas-por-pagar') => ({
    eventoId: `e${e.apertura.tardiasCanceladas.length}`,
    moduloQueInforma,
    compra: datos,
  });
  const perdidas = async (conTardias = true) =>
    perdidasDeModulosApagados({ modulosApagados: e.modulosApagados, apertura: e.apertura }, operador, {
      antesDe: 'cerrar la carga',
      conTardias,
    });

  beforeEach(async () => {
    await e.alReabrir.ejecutar(operador);
  });

  it('nombra al que solo tenía registros tardíos; encendido, no', async () => {
    e.apertura.tardiasCanceladas.push(tardia(null, 'caja-chica'));

    expect(await perdidas()).toEqual([]);
    e.modulosApagados.apagados.set('caja-chica', 'Caja chica');

    expect(await perdidas()).toEqual([
      expect.objectContaining({
        nombreDelModulo: 'Caja chica',
        codigo: 'apertura_de_modulo_apagado',
        aviso: expect.stringContaining('se registró tarde'),
      }),
    ]);
    expect(await perdidas(false)).toEqual([]);
  });

  it('el que ya se nombra por su apertura cancelada no se repite', async () => {
    e.apertura.tardiasCanceladas.push(tardia(null, 'bancos'));
    apagar('bancos');

    expect(await perdidas()).toHaveLength(1);
  });

  it('avisa la compra tardía con líneas de activo fijo o de inventario, con su módulo y su monto', async () => {
    e.apertura.tardiasCanceladas.push(
      tardia(compra([linea({ esActivoFijo: true }), linea({ enPuenteDeInventario: true })])),
      tardia(compra([linea({ esActivoFijo: true, totalCentavos: 56_000, ivaCentavos: 6_000 })], 'nota_de_credito')),
    );
    e.modulosApagados.apagados.set('activos-fijos', 'Activos fijos');
    e.modulosApagados.apagados.set('inventarios', 'Inventarios');

    const avisos = (await perdidas()).map((p) => [p.nombreDelModulo, p.codigo, p.aviso.match(/Q \d+\.\d{2}/)?.[0]]);

    expect(avisos).toEqual([
      ['Activos fijos', 'compra_tardia_de_modulo_apagado', 'Q 500.00'],
      ['Inventarios', 'compra_tardia_de_modulo_apagado', 'Q 1000.00'],
    ]);
  });

  it('una compra de gasto, o con el módulo encendido, no avisa', async () => {
    e.apertura.tardiasCanceladas.push(tardia(compra([linea({})])), tardia(compra([linea({ esActivoFijo: true })])));

    expect(await perdidas()).toEqual([]);
  });
});

describe('cerrar la carga con un inicio «posterior» que la carga alcanzó', () => {
  it('se rechaza y explica la salida', async () => {
    await e.alReabrir.ejecutar(operador);
    const inicio = await e.inicio();
    inicio.cambiarDatos({ ...inicio.instantanea(), fecha: '2026-07-01', caso: 'posterior' });
    await e.inicios.guardar(inicio);

    await expect(e.alCerrar.ejecutar(operador, { fechaDeInicio: '2026-07-01' })).rejects.toThrow(InicioInvalido);
  });
});
