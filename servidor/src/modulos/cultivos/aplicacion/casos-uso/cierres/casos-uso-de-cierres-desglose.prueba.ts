import { beforeEach, describe, expect, it } from 'vitest';
import {
  TODO,
  armarCierres,
  conCosecha,
  operadorDeCierres as operador,
  renglonDeCosecha,
} from '../../../pruebas/armar-cierres.soporte.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ReabrirCiclo } from './reabrir-ciclo.js';

let a: ReturnType<typeof armarCierres>;

const cerrar = () =>
  new CerrarCiclo(a.dependencias).ejecutar(operador, { cicloId: a.ciclo.id.valor, solicitud: {}, vista: TODO });
const evento = (nombre: string) => a.publicador.publicados.find((e) => e.nombre === nombre);

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
});

describe('el desglose del cierre', () => {
  it('anuncia la versión 2 con las entradas y el deterioro, que suma lo del cierre', async () => {
    a.costos.renglonesFijos = [
      renglonDeCosecha('a', { costoProvisionalCentavos: 20_000, valorDeReferenciaCentavos: 25_000 }),
    ];

    const { cierre } = await cerrar();

    const cerrado = evento('cultivos.ciclo_cerrado')!;
    const datos = cerrado.datos as { entradas: Array<{ deterioroCentavos: number }>; deterioroCentavos: number };
    expect(cerrado.version).toBe(2);
    expect(cierre.deterioro).not.toBe('0.00');
    expect(datos.entradas.reduce((s, e) => s + e.deterioroCentavos, 0)).toBe(datos.deterioroCentavos);
    expect(a.inventario.desgloses).toHaveLength(1);
  });

  it('cierra el ciclo antes de pedir el ajuste a Inventarios', async () => {
    let abierto: boolean | null = null;
    const ajustar = a.inventario.ajustar.bind(a.inventario);
    a.inventario.ajustar = async (quien, pedido) => {
      abierto = a.ciclo.estaAbierto();
      return ajustar(quien, pedido);
    };

    await cerrar();

    expect(abierto).toBe(false);
  });

  it('sin deterioro no pide el desglose, y la reapertura no lo repite', async () => {
    await cerrar();

    await new ReabrirCiclo(a.dependencias).ejecutar(operador, {
      cicloId: a.ciclo.id.valor,
      motivo: 'Error',
      vista: TODO,
    });

    expect(a.inventario.desgloses).toHaveLength(0);
    const reabierto = evento('cultivos.ciclo_reabierto')!;
    expect(reabierto.version).toBe(1);
    expect(reabierto.datos).not.toHaveProperty('entradas');
    expect(reabierto.datos).not.toHaveProperty('salidas');
  });
});
