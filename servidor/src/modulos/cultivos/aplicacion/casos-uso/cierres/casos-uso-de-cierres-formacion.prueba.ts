import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CierreDeFormacion } from '../../../dominio/errores-de-cierres.js';
import { Plantacion } from '../../../dominio/plantacion.js';
import { CiclosEnMemoria } from '../../../pruebas/dobles-de-labores.js';
import { TODO, armarCierres, operadorDeCierres as operador } from '../../../pruebas/armar-cierres.soporte.js';
import { cicloNuevo } from '../../../pruebas/escenario-de-cosechas.soporte.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ReabrirCiclo } from './reabrir-ciclo.js';

let a: ReturnType<typeof armarCierres>;
let plantacion: Plantacion;
let formacion: ReturnType<typeof cicloNuevo>;

/** Un cafetal en formación con Q500.00 de costo, de los cuales Q200.00 ya se anotaron como pérdida parcial. */
beforeEach(() => {
  a = armarCierres();
  plantacion = Plantacion.crear(Identificador.desde(operador.empresaId), {
    ...{ codigo: 'CAFE-1', localidadId: crypto.randomUUID(), cultivoId: crypto.randomUUID(), variedadId: null },
    ...{ fechaDeSiembra: '2026-06-01', plantas: 4000, distanciamiento: null, observaciones: null },
    parcelas: [{ parcelaId: crypto.randomUUID(), superficieCentesimas: 350_000 }],
  });
  a.plantaciones.plantaciones.push(plantacion);
  formacion = cicloNuevo({ clase: 'formacion', plantacionId: plantacion.id.valor });
  a.dependencias.ciclos = new CiclosEnMemoria([formacion]);
  a.costos.totalesFijos = {
    ...{ costoRealCentavos: 50_000, costoProvisionalCentavos: 0, perdidasCentavos: 20_000 },
    ...{ saldoCentavos: 30_000, trasladoAActivoCentavos: 0 },
  };
  a.costos.perdidasFijas = { ultimaFecha: '2026-09-01', hayPerdidaTotal: true };
});

const cerrar = () =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: formacion.id.valor, solicitud: {}, vista: TODO });
const reabrir = () =>
  new ReabrirCiclo(a.dependencias).ejecutar(operador, {
    cicloId: formacion.id.valor,
    motivo: 'La pérdida no era total',
    vista: TODO,
  });
const filas = () => a.auxiliar.filas.map((f) => [f.origen, f.montoCentavos, f.esReversa]);

describe('una formación con pérdida total', () => {
  it('se cierra: el saldo va a deterioro del ciclo, no pasa nada a Inventarios y la plantación queda perdida', async () => {
    const { cierre } = await cerrar();

    expect(cierre).toMatchObject({ estado: 'vigente', deterioro: '300.00', ajustado: '0.00', diferencia: '300.00' });
    expect(filas()).toEqual([['deterioro_del_ciclo', -30_000, false]]);
    expect(a.inventario.pedidos).toEqual([]);
    expect(formacion.instantanea().estado).toBe('cerrado');
    expect(plantacion.instantanea()).toMatchObject({
      ...{ estado: 'perdida', fechaDeRetiro: '2026-10-20', activoFijoId: null },
      causaDeRetiro: expect.stringContaining('Pérdida total'),
    });
    expect(a.auditoria.acciones()).toEqual(['cultivos.plantaciones:cerrar', 'cultivos.ciclos:cerrar']);
    expect(a.auditoria.entradas[0]?.anterior).toMatchObject({
      ...{ id: plantacion.id.valor, estado: 'en_formacion' },
      parcelas: [{ parcelaId: 'parcela-1' }],
    });
  });

  it('las cosechas de formación a valor de referencia no cuentan: sin pérdidas no hay nada que cerrar', async () => {
    a.costos.renglonesFijos = [];
    a.costos.perdidasFijas = { ultimaFecha: null, hayPerdidaTotal: false };

    await expect(cerrar()).rejects.toBeInstanceOf(CierreDeFormacion);
    expect(plantacion.instantanea().estado).toBe('en_formacion');
  });

  it('con pérdida parcial se sigue rechazando con cierre_de_formacion', async () => {
    a.costos.perdidasFijas = { ultimaFecha: '2026-09-01', hayPerdidaTotal: false };

    await expect(cerrar()).rejects.toMatchObject({ codigo: 'cierre_de_formacion' });
    expect(a.cierres.cierres).toEqual([]);
  });

  it('reabrir el cierre devuelve la plantación a en_formacion y deshace el deterioro', async () => {
    await cerrar();
    await reabrir();

    expect(plantacion.instantanea()).toMatchObject({
      estado: 'en_formacion',
      fechaDeRetiro: null,
      causaDeRetiro: null,
    });
    expect(formacion.instantanea().estado).toBe('en_curso');
    expect(filas()).toEqual([
      ['deterioro_del_ciclo', -30_000, false],
      ['deterioro_del_ciclo', 30_000, true],
    ]);
  });

  it('reabrirla no guarda fecha de corte: sigue en los repartos y ocupando la parcela', async () => {
    await cerrar();
    await reabrir();

    expect(formacion.instantanea()).toMatchObject({ estado: 'en_curso', fechaDeCierreRevertido: null });
  });

  it('reabrirla avisa de los repartos hechos sin la plantación, y sin repartos no avisa', async () => {
    await cerrar();
    a.dependencias.repartos = { mesesSinElCiclo: async () => ['2026-11-01', '2026-12-01'] };

    const { avisos } = await reabrir();

    expect(avisos).toEqual([
      {
        codigo: 'repartos_sin_la_plantacion',
        mensaje:
          'Los repartos de 11/2026 a 12/2026 no incluyeron esta plantación; anúlelos y vuelva a repartir si corresponde.',
      },
    ]);
  });

  it('la reversa lleva la fecha del cierre aunque se reabra después', async () => {
    await cerrar();
    a.dependencias.reloj = { hoy: async () => '2026-11-05' };

    await reabrir();

    expect(a.auxiliar.filas.map((f) => [f.origen, f.esReversa, f.fecha])).toEqual([
      ['deterioro_del_ciclo', false, '2026-10-20'],
      ['deterioro_del_ciclo', true, '2026-10-20'],
    ]);
  });
});
