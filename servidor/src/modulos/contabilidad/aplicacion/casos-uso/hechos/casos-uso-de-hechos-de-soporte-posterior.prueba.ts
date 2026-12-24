/** El acta o el soporte que llega después: desde qué cuenta se mueve el gasto y cuándo no se mueve. */
import { beforeEach, describe, expect, it } from 'vitest';
import { armarEscenarioDeHechos, eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Cuenta } from '../../../dominio/cuenta.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;
const cuentas = {} as Record<'enProceso' | 'perdidas' | 'noDeducible' | 'conActa' | 'inventario', string>;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
  const crear = async (codigo: string, nombre: string) => (await e.crearDetalle({ codigo, nombre })).id;
  cuentas.enProceso = await crear('1.4', 'Cultivos en proceso');
  cuentas.perdidas = await crear('1.6', 'Pérdidas y faltantes');
  cuentas.noDeducible = await crear('1.8', 'No deducibles');
  cuentas.conActa = await crear('1.9', 'Con acta');
  cuentas.inventario = e.caja.id;
  e.enlaces.enlazar('cultivos_en_proceso', cuentas.enProceso, 'maiz');
  e.enlaces.enlazar('perdidas_agricolas', cuentas.perdidas);
  e.enlaces.enlazar('inventario', cuentas.inventario, 'suministros');
  enlazarSinSoporte(cuentas.perdidas);
  enlazarConSoporte(cuentas.perdidas);
});

function enlazarSinSoporte(cuentaId: string): void {
  e.enlaces.enlazar('perdidas_agricolas', cuentaId, 'sin_acta');
  e.enlaces.enlazar('faltantes_de_inventario', cuentaId, 'sin_soporte');
}

function enlazarConSoporte(cuentaId: string): void {
  e.enlaces.enlazar('perdidas_agricolas', cuentaId, 'con_acta');
  e.enlaces.enlazar('faltantes_de_inventario', cuentaId, 'con_soporte');
}

/** Debe menos Haber de cada cuenta en todas las partidas automáticas vivas (las reversas incluidas). */
function saldos(): Record<string, number> {
  const resultado: Record<string, number> = {};
  for (const partida of e.partidasAutomaticas().filter((p) => p.instantanea().estado === 'contabilizada'))
    for (const { cuentaId, debe, haber } of partida.lineas)
      resultado[cuentaId] = (resultado[cuentaId] ?? 0) + debe - haber;
  return Object.fromEntries(Object.entries(resultado).filter(([, saldo]) => saldo !== 0));
}

const perdida = (cambios: object = {}) => ({
  ...{ empresaId: 'e', localidadId: 'loc-1', cicloId: 'ciclo-1', cultivoId: 'maiz', claseDeCiclo: 'anual' },
  ...{ perdidaId: 'p-1', fecha: '2026-05-10', causa: 'granizo', soporte: 'ninguno', conActa: false },
  ...{ montoCentavos: 90_000 },
  ...cambios,
});

const registrada = (cambios?: object) => eventoRegistrado('cultivos.perdida_registrada', perdida(cambios));

const conActa = (fecha: string, fechaDeLaPerdida = '2026-05-10') =>
  eventoRegistrado('cultivos.perdida_reclasificada', perdida({ fecha, fechaDeLaPerdida, conActa: true }));

const anulada = (fecha: string) => eventoRegistrado('cultivos.perdida_anulada', perdida({ fecha }));

describe('el acta de una pérdida y el enlace que cambió', () => {
  it('abona la cuenta que cargó la pérdida aunque sin_acta apunte hoy a otra', async () => {
    await e.avisar(registrada());
    enlazarSinSoporte(cuentas.noDeducible);

    await e.avisar(conActa('2026-05-20'));

    expect(saldos()).toEqual({ [cuentas.perdidas]: 90_000, [cuentas.enProceso]: -90_000 });
    expect(e.partidasAutomaticas()).toHaveLength(1);
  });

  it('en el otro sentido mueve desde la no deducible, aunque hoy las dos llaves vayan juntas', async () => {
    enlazarSinSoporte(cuentas.noDeducible);
    await e.avisar(registrada());
    enlazarSinSoporte(cuentas.perdidas);
    const acta = conActa('2026-05-20');

    await e.avisar(acta);

    expect(e.hechos.de(acta.id)?.estado).toBe('contabilizado');
    expect(saldos()).toEqual({ [cuentas.perdidas]: 90_000, [cuentas.enProceso]: -90_000 });
  });

  it('con las dos llaves en la misma cuenta no hay partida', async () => {
    const acta = conActa('2026-05-20');

    await e.avisar(registrada(), acta);

    expect(e.hechos.de(acta.id)?.estado).toBe('sin_partida');
  });

  it('anular después de reclasificar deja todas las cuentas en cero', async () => {
    enlazarSinSoporte(cuentas.noDeducible);
    enlazarConSoporte(cuentas.conActa);

    await e.avisar(registrada(), conActa('2026-05-20'));
    expect(saldos()).toEqual({ [cuentas.conActa]: 90_000, [cuentas.enProceso]: -90_000 });
    await e.avisar(anulada('2026-05-25'));

    expect(saldos()).toEqual({});
  });

  it('con la cuenta original inactiva queda con error y no usa otra', async () => {
    enlazarSinSoporte(cuentas.noDeducible);
    enlazarConSoporte(cuentas.conActa);
    await e.avisar(registrada());
    const original = await e.cuentas.buscar(Identificador.desde(cuentas.noDeducible));
    await e.cuentas.guardar(Cuenta.reconstruir({ ...original!.instantanea(), activo: false }));
    const acta = conActa('2026-05-20');

    await e.avisar(acta);

    expect(e.hechos.de(acta.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'cuenta_inactiva' });
    expect(saldos()).toEqual({ [cuentas.noDeducible]: 90_000, [cuentas.enProceso]: -90_000 });
  });
});

describe('el acta de una pérdida y el ejercicio', () => {
  it('con el gasto en la contabilidad del año anterior no hay partida y queda el aviso con su monto (H1)', async () => {
    enlazarSinSoporte(cuentas.noDeducible);
    await e.avisar(registrada({ fecha: '2026-12-10' }));
    const acta = conActa('2027-01-15', '2026-12-10');

    await e.avisar(acta);

    expect(e.hechos.de(acta.id)).toMatchObject({ estado: 'sin_partida' });
    expect(e.hechos.de(acta.id)?.errorDetalle).toContain('no se movieron Q 900.00');
    expect(e.hechos.avisos.get(acta.id)).toBe('soporte_de_ejercicio_anterior');
    expect(saldos()).toEqual({ [cuentas.noDeducible]: 90_000, [cuentas.enProceso]: -90_000 });
  });

  it('con el mes cerrado queda en el primer día abierto del mismo año', async () => {
    enlazarSinSoporte(cuentas.noDeducible);
    await e.avisar(registrada());
    e.periodos.poner(2026, 6, 'cerrado');

    await e.avisar(conActa('2026-06-15'));

    expect(e.partidasAutomaticas().at(-1)?.instantanea()).toMatchObject({
      fecha: '2026-07-01',
      fechaDelHecho: '2026-06-15',
    });
  });

  it('pérdida de diciembre asentada en enero con acta de enero: el gasto es del año nuevo y se mueve (H1)', async () => {
    enlazarSinSoporte(cuentas.noDeducible);
    e.periodos.poner(2026, 12, 'cerrado');
    await e.avisar(registrada({ fecha: '2026-12-31' }));
    const acta = conActa('2027-01-01', '2026-12-31');

    await e.avisar(acta);

    expect(e.hechos.de(acta.id)?.estado).toBe('contabilizado');
    expect(saldos()).toEqual({ [cuentas.perdidas]: 90_000, [cuentas.enProceso]: -90_000 });
    await e.avisar(anulada('2027-01-05'));
    expect(saldos()).toEqual({});
  });
});

const renglon = (costoCentavos: number, cambios: object = {}) => ({
  ...{ tipoDeInventario: 'suministros', causa: 'robo_o_hurto', conSoporte: false },
  ...{ costoCentavos, destinoOriginal: null, destinoDelSobrante: null },
  ...cambios,
});

const ajusteDe = (documentoId: string, renglones: object[]) =>
  eventoRegistrado(
    'inventarios.ajuste_aprobado',
    { empresaId: 'e', documentoId, numero: 1, numeroDeAjuste: 1, fecha: '2026-05-10', renglones },
    2,
  );

const ajuste = () => ajusteDe('aj-1', [renglon(750), renglon(500, { conSoporte: true })]);

/** Corrige un faltante sin soporte de otro ajuste que se había anotado mal. */
const correccion = (costoCentavos: number) =>
  renglon(costoCentavos, {
    causa: 'error_de_registro',
    destinoOriginal: {
      ...{ documentoId: 'aj-0', clase: 'ajuste', conSoporte: false, destino: null },
      ...{ conceptoDeGastoId: null, localidadId: null, departamentoId: null },
    },
  });

const soporte = () =>
  eventoRegistrado('inventarios.soporte_de_faltante_completado', {
    ...{ empresaId: 'e', documentoId: 'aj-1', fecha: '2026-05-20', fechaDelFaltante: '2026-05-10' },
    ...{ costoCentavos: 750, tipoDeInventario: 'suministros' },
  });

describe('el soporte de un faltante en un ajuste con otro que ya lo tenía', () => {
  it('abona la cuenta del faltante sin soporte, no la del primer cargo ni la del enlace de hoy', async () => {
    enlazarSinSoporte(cuentas.noDeducible);
    enlazarConSoporte(cuentas.conActa);
    await e.avisar(ajuste());
    enlazarSinSoporte(cuentas.perdidas);

    await e.avisar(soporte());

    expect(saldos()).toEqual({ [cuentas.conActa]: 1_250, [cuentas.inventario]: -1_250 });
  });
});

describe('el soporte de un faltante en un ajuste que además corrige el faltante sin soporte de otro', () => {
  it.each([300, 750])('mueve los 750 completos aunque la corrección sea de %i', async (corregido) => {
    enlazarSinSoporte(cuentas.noDeducible);
    enlazarConSoporte(cuentas.conActa);
    await e.avisar(ajusteDe('aj-0', [renglon(corregido)]));
    await e.avisar(ajusteDe('aj-1', [renglon(750), correccion(corregido)]));
    const completado = soporte();

    await e.avisar(completado);

    expect(e.hechos.de(completado.id)?.estado).toBe('contabilizado');
    expect(saldos()).toEqual({ [cuentas.conActa]: 750, [cuentas.inventario]: -750 });
  });
});
