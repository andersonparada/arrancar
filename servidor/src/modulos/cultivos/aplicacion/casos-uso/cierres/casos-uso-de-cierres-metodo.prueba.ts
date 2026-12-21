import { beforeEach, describe, expect, it } from 'vitest';
import {
  TODO,
  armarCierres,
  conCosecha,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ReabrirCiclo } from './reabrir-ciclo.js';

let a: ReturnType<typeof armarCierres>;

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
});

const cerrar = () =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud: {}, vista: TODO });

describe('el método del cierre (decisión 3 del 2026-12-16)', () => {
  it('guarda los tres valores con que se midió el costo conjunto y su origen', async () => {
    a.configuracion.metodo.coproductoAparte = 'valor_neto';
    a.configuracion.metodo.sinProduccionEsperada = 'bloquear';

    const { cierre } = await cerrar();

    expect(cierre.metodo).toEqual({
      coproductoAparte: 'valor_neto',
      subproductoAparte: 'valor_neto_con_tope',
      sinProduccionEsperada: 'bloquear',
      origen: 'vigente_al_cerrar',
    });
  });

  it('el método queda con el cierre aunque la configuración cambie después', async () => {
    const { cierre } = await cerrar();
    a.configuracion.metodo.coproductoAparte = 'rechazar';

    expect((await a.dependencias.consultas.obtener(cierre.id)).metodo.coproductoAparte).toBe('equivalente_por_valor');
  });

  it('al reabrir se conserva el rastro del cierre anulado', async () => {
    const { cierre } = await cerrar();

    await new ReabrirCiclo(a.dependencias).ejecutar(operador, {
      cicloId: a.ciclo.id.valor,
      motivo: 'Corregir una cosecha',
      vista: TODO,
    });

    const anulado = await a.dependencias.consultas.obtener(cierre.id);
    expect(anulado.estado).toBe('revertido');
    expect(anulado.metodo.origen).toBe('vigente_al_cerrar');
  });

  it('un ciclo con la configuración copiada la usa aunque la vigente cambie (copia_del_ciclo)', async () => {
    a.ciclo.fijarConfiguracionDeCosechas({
      coproductoAparte: 'rechazar',
      subproductoAparte: 'sin_valor',
      sinProduccionEsperada: 'bloquear',
    });
    a.configuracion.metodo.coproductoAparte = 'valor_neto';

    const { cierre } = await cerrar();

    expect(cierre.metodo).toEqual({
      coproductoAparte: 'rechazar',
      subproductoAparte: 'sin_valor',
      sinProduccionEsperada: 'bloquear',
      origen: 'copia_del_ciclo',
    });
  });

  it('un ciclo que nunca tuvo cosechas copia en el ciclo la vigente al cerrar', async () => {
    a.configuracion.metodo.subproductoAparte = 'sin_valor';
    expect(a.ciclo.configuracionDeCosechas).toBeNull();

    await cerrar();

    expect(a.ciclo.configuracionDeCosechas).toEqual({
      coproductoAparte: 'equivalente_por_valor',
      subproductoAparte: 'sin_valor',
      sinProduccionEsperada: 'avisar',
    });
  });

  it('al reabrir y cerrar de nuevo usa la misma copia aunque la configuración cambie', async () => {
    await cerrar();
    a.configuracion.metodo.coproductoAparte = 'rechazar';
    await new ReabrirCiclo(a.dependencias).ejecutar(operador, {
      cicloId: a.ciclo.id.valor,
      motivo: 'Corregir una cosecha',
      vista: TODO,
    });

    const { cierre } = await cerrar();

    expect(cierre.metodo).toEqual({
      coproductoAparte: 'equivalente_por_valor',
      subproductoAparte: 'valor_neto_con_tope',
      sinProduccionEsperada: 'avisar',
      origen: 'copia_del_ciclo',
    });
  });
});
