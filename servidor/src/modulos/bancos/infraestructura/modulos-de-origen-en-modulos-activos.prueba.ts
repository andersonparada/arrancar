import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { Mediador } from '../../core/mediador/aplicacion/mediador.js';
import { ModulosDeOrigenEnModulosActivos } from './modulos-de-origen-en-modulos-activos.js';

function armar(activos: string[], admite: boolean) {
  const enviadas: string[] = [];
  const ordenes = {
    enviar: async (_operador: unknown, orden: string) => {
      enviadas.push(orden);
      return { admite };
    },
  } as unknown as Pick<Mediador, 'enviar'>;
  const origen = new ModulosDeOrigenEnModulosActivos({ activosPara: async () => new Set(activos) }, ordenes);
  return { origen, enviadas };
}

describe('módulos de origen de Bancos con Ventas y cobros (§24.6-C)', () => {
  it('con la cartera encendida, Ventas y cobros cuenta como origen', async () => {
    const { origen } = armar(['bancos', 'cuentas-por-cobrar'], true);

    expect([...(await origen.activos(operadorDePrueba()))]).toEqual(['bancos', 'cuentas-por-cobrar']);
  });

  it('con la cartera apagada, activos() lo deja fuera para no reservar conceptos que nadie registra', async () => {
    const { origen } = armar(['bancos', 'cuentas-por-cobrar'], false);

    expect([...(await origen.activos(operadorDePrueba()))]).toEqual(['bancos']);
  });

  it('pero estaActivo() sigue diciendo que el módulo está activo, para que el revisor de cambios le avise', async () => {
    const { origen } = armar(['bancos', 'cuentas-por-cobrar'], false);

    expect(await origen.estaActivo(operadorDePrueba(), 'cuentas-por-cobrar')).toBe(true);
  });

  it('sin el módulo no se le pregunta nada', async () => {
    const { origen, enviadas } = armar(['bancos'], true);

    await origen.activos(operadorDePrueba());

    expect(enviadas).toEqual([]);
  });
});
