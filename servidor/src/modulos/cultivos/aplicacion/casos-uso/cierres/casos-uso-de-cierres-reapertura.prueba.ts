import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Plantacion } from '../../../dominio/plantacion.js';
import {
  TODO,
  armarCierres,
  conCosecha,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import { cicloNuevo } from '../../../pruebas/escenario-de-cosechas.soporte.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import type { OcupacionAbierta } from '../../puertos/siembras.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ReabrirCiclo } from './reabrir-ciclo.js';

let a: ReturnType<typeof armarCierres>;

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
});

const ciclosDe = (cambios: Partial<OcupacionAbierta> = {}): OcupacionAbierta => ({
  parcelaId: 'parcela-1',
  ...{ cicloId: 'otro', codigoDelCiclo: 'MILPA-2', clase: 'anual', desde: '2026-09-01', hasta: null },
  ...{ areaCentesimas: 100_000, asociado: false },
  ...cambios,
});

const reabrir = (cicloId = a.ciclo.id.valor) =>
  new ReabrirCiclo(a.dependencias).ejecutar(operador, { cicloId, motivo: 'Corregir', vista: TODO });
const cerrar = () =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud: {}, vista: TODO });

describe('reabrir un ciclo anual cuya parcela ya tiene otro ocupante', () => {
  it('sin nadie más reabre sin avisos', async () => {
    await cerrar();

    const { avisos } = await reabrir();

    expect(avisos).toEqual([]);
    expect(a.ciclo.instantanea()).toMatchObject({ estado: 'en_curso', fechaDeCierreRevertido: '2026-10-20' });
  });

  it('la reversa del cierre lleva la fecha del cierre aunque se reabra en el mes siguiente, y el ciclo anual guarda su corte', async () => {
    await cerrar();
    a.dependencias.reloj = { hoy: async () => '2026-11-05' };

    await reabrir();

    const reversas = a.auxiliar.filas.filter((fila) => fila.esReversa);
    expect(reversas.length).toBeGreaterThan(0);
    expect(reversas.every((fila) => fila.fecha === '2026-10-20')).toBe(true);
    expect(a.ciclo.instantanea().fechaDeCierreRevertido).toBe('2026-10-20');
  });

  it('con traslape permitido (el área cabe) reabre y avisa por cada parcela', async () => {
    await cerrar();
    a.parcelasOcupadas.ciclos = [ciclosDe()];

    const { avisos } = await reabrir();

    expect(a.ciclo.instantanea().estado).toBe('en_curso');
    expect(avisos).toHaveLength(2);
    expect(avisos[0]).toMatchObject({ codigo: 'parcela_con_otro_ocupante' });
    expect(avisos[0]?.mensaje).toMatch(/^La parcela Parcela .+ ya tiene el ciclo MILPA-2 desde 01\/09\/2026\.$/);
  });

  it('con el área doble se rechaza con la lista de lo que la ocupa y el ciclo sigue cerrado', async () => {
    await cerrar();
    a.parcelasOcupadas.utilCentesimas = 150_000;
    a.parcelasOcupadas.ciclos = [ciclosDe()];
    a.parcelasOcupadas.plantaciones = [{ codigo: 'CAFE-9', desde: '2026-08-01' }];

    const intento = reabrir();

    await expect(intento).rejects.toMatchObject({
      codigo: 'parcela_ocupada_al_reabrir',
      detalles: {
        ocupantes: [expect.objectContaining({ codigo: 'MILPA-2' }), expect.objectContaining({ codigo: 'CAFE-9' })],
      },
    });
    expect(a.ciclo.instantanea().estado).toBe('cerrado');
    expect(a.auditoria.acciones()).toEqual(['cultivos.ciclos:cerrar']);
  });

  it('con rechazar no reabre si hay otro ciclo posterior, aunque el área quepa', async () => {
    await cerrar();
    a.configuracion.reabrir = 'rechazar';
    a.parcelasOcupadas.ciclos = [ciclosDe({ desde: '2026-10-25' })];

    await expect(reabrir()).rejects.toMatchObject({ codigo: 'reapertura_con_parcela_ocupada' });
    a.configuracion.reabrir = 'por_fechas_reales';
    await expect(reabrir()).resolves.toMatchObject({ avisos: [] });
  });

  it('un ciclo que empezó antes de la siembra no es posterior y con rechazar no impide reabrir', async () => {
    await cerrar();
    a.configuracion.reabrir = 'rechazar';
    a.parcelasOcupadas.ciclos = [ciclosDe({ desde: '2026-01-01', hasta: '2026-03-01' })];

    await expect(reabrir()).resolves.toMatchObject({ avisos: [] });
  });
});

describe('reabrir una formación perdida con otra plantación en su parcela', () => {
  it('se rechaza siempre, con la plantación y su fecha', async () => {
    const plantacion = Plantacion.crear(Identificador.desde(operador.empresaId), {
      ...{ codigo: 'CAFE-1', localidadId: crypto.randomUUID(), cultivoId: crypto.randomUUID(), variedadId: null },
      ...{ fechaDeSiembra: '2026-06-01', plantas: 4000, distanciamiento: null, observaciones: null },
      parcelas: [{ parcelaId: crypto.randomUUID(), superficieCentesimas: 350_000 }],
    });
    a.plantaciones.plantaciones.push(plantacion);
    const formacion = cicloNuevo({ clase: 'formacion', plantacionId: plantacion.id.valor });
    a.dependencias.ciclos = new CiclosEnMemoria([formacion]);
    a.costos.totalesFijos = {
      ...{ costoRealCentavos: 50_000, costoProvisionalCentavos: 0, perdidasCentavos: 20_000 },
      ...{ saldoCentavos: 30_000, trasladoAActivoCentavos: 0 },
    };
    a.costos.perdidasFijas = { ultimaFecha: '2026-09-01', hayPerdidaTotal: true };
    await new CerrarCiclo(a.dependencias).ejecutar(operador, {
      cicloId: formacion.id.valor,
      solicitud: {},
      vista: TODO,
    });
    a.parcelasOcupadas.plantaciones = [{ codigo: 'CAFE-2', desde: '2026-11-01' }];

    const intento = reabrir(formacion.id.valor);

    await expect(intento).rejects.toMatchObject({ codigo: 'plantacion_nueva_en_la_parcela' });
    await expect(intento).rejects.toThrow(
      /ya tiene la plantación CAFE-2 sembrada el 2026-11-01; anule o ajuste esa siembra antes de reabrir/,
    );
    expect(plantacion.instantanea().estado).toBe('perdida');
  });
});
