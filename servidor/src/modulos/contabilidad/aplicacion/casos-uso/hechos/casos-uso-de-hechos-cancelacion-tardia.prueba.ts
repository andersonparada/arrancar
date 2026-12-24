import { beforeEach, describe, expect, it } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado, operador } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { nota } from '../../../pruebas/escenario-de-costo-asignado.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  e.enlaces.enlazar('gasto_de_depreciacion', e.cuentasDeHechos.gasto.id, 'clase-1');
  e.enlaces.enlazar('depreciacion_acumulada', await crear('1.6', 'Depreciación acumulada'), 'clase-1');
  e.enlaces.enlazar('cultivos_en_proceso', await crear('1.4', 'Cultivos en proceso'), 'maiz');
  e.enlaces.enlazar('cuenta_bancaria', e.banco.id, 'banco-1');
  e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-1');
  // La apertura se armó antes de que ocurrieran los eventos: lo anterior al inicio que llega ahora se registra tarde.
  (await e.inicios.obtener())!.marcarIniciada({ en: new Date('2000-01-01'), por: 'u', modulos: [] });
});

const cuota = { activoId: 'activo-1', claseId: 'clase-1', libro: 'contable', montoCentavos: 50_000, ocioso: false };
const cierre = () =>
  eventoRegistrado('activos-fijos.depreciacion_cerrada', {
    empresaId: operador.empresaId,
    periodo: '2025-12-01',
    cuotas: [{ ...cuota, incisoFiscal: 'a', localidadId: 'loc-1', departamentoId: null }],
  });

const reapertura = () =>
  eventoRegistrado('activos-fijos.depreciacion_reabierta', { empresaId: operador.empresaId, periodo: '2025-12-01' });

const datosDeCargo = (cargoId: string) => ({
  ...{ empresaId: operador.empresaId, localidadId: 'loc-1', cicloId: 'ciclo-1', cultivoId: 'maiz' },
  ...{ claseDeCiclo: 'anual', fecha: '2025-12-31', mes: '2025-12-01', cargoId, activoFijoId: 'activo-1' },
  ...{ claseDeActivoId: 'clase-1', aBolsa: false, montoCentavos: 30_000 },
});
const cargado = (cargoId: string) => eventoRegistrado('cultivos.depreciacion_cargada', datosDeCargo(cargoId));
const cargoAnulado = (cargoId: string) =>
  eventoRegistrado('cultivos.cargo_de_depreciacion_anulado', datosDeCargo(cargoId));

const vigentesDe = (modulo: string) =>
  e.partidasAutomaticas().filter((p) => {
    const datos = p.instantanea();
    const reversada = e.partidasAutomaticas().some((q) => q.instantanea().reversaDeId?.valor === datos.id.valor);
    return datos.origenModulo === modulo && datos.estado === 'contabilizada' && !datos.reversaDeId && !reversada;
  });

describe('cancelación anterior al inicio con partida vigente (registrada tarde)', () => {
  it('cargo tardío, reapertura, nuevo cierre y nuevo cargo: una sola partida vigente de cada uno', async () => {
    await e.avisar(cierre(), cargado('cargo-1'));
    const anulado = cargoAnulado('cargo-1');
    const reabierta = reapertura();

    await e.avisar(anulado, reabierta);
    await e.avisar(cierre(), cargado('cargo-2'));

    expect([e.hechos.de(anulado.id)!.estado, e.hechos.de(reabierta.id)!.estado]).toEqual([
      'contabilizado',
      'contabilizado',
    ]);
    expect(vigentesDe('activos-fijos.cierres')).toHaveLength(1);
    expect(vigentesDe('cultivos.cargos-por-depreciacion')).toHaveLength(1);
  });

  it('con el mes de inicio cerrado, reabrir la depreciación se rechaza con el veto', async () => {
    await e.avisar(cierre(), cargado('cargo-1'));
    e.periodos.poner(2026, 1, 'cerrado');

    await expect(e.avisar(reapertura())).rejects.toThrow(/cerrado/i);
    expect(vigentesDe('activos-fijos.cierres')).toHaveLength(1);
  });

  it('reabrir un cierre registrado tarde deshace su partida', async () => {
    await e.avisar(cierre());
    const [original] = vigentesDe('activos-fijos.cierres');

    await e.avisar(reapertura());

    expect(original!.estado).toBe('anulada');
  });

  it('un movimiento de Bancos registrado tarde y eliminado: su partida se deshace', async () => {
    await e.avisar(eventoRegistrado('bancos.movimiento_registrado', nota({ fecha: '2025-12-10' })));
    const [original] = e.partidasAutomaticas();
    const eliminado = eventoRegistrado('bancos.movimiento_eliminado', {
      movimientoId: 'mov-1',
      causa: 'eliminacion',
      transferenciaId: null,
      fechaOriginal: '2025-12-10',
    });

    await e.avisar(eliminado);

    expect(original!.estado).toBe('anulada');
    expect(e.hechos.de(eliminado.id)!.estado).toBe('contabilizado');
  });

  it('la baja de algo que recogió la apertura queda anterior al inicio, sin partida', async () => {
    const anulado = eventoRegistrado('bancos.movimiento_anulado', {
      empresaId: operador.empresaId,
      movimientoId: 'mov-apertura',
      forma: 'con_inverso',
      fecha: '2025-12-15',
    });

    await e.avisar(anulado);

    expect(e.hechos.de(anulado.id)!.estado).toBe('anterior_al_inicio');
    expect(e.partidasAutomaticas()).toHaveLength(0);
  });
});
