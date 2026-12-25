import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { RevisarCierreDeCargaEnElLibro } from './revisar-cierre-de-carga-en-el-libro.js';

function revisar(fechaDeInicio: string, anteriores = 0) {
  const compras = { contarEmitidasAntesDe: async () => anteriores };
  const caso = new RevisarCierreDeCargaEnElLibro({ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), compras });
  return caso.ejecutar(operadorDePrueba(), { fechaDeInicio });
}

describe('revisión del Libro de compras al cerrar la carga inicial', () => {
  it('con día 1 y sin compras anteriores no tiene nada que decir', async () => {
    expect(await revisar('2026-03-01')).toBeNull();
    expect(await revisar('2026-01-01')).toBeNull();
  });

  it('el 15 de marzo el mes queda partido y las compras del 1 al 14 no están en el libro', async () => {
    expect(await revisar('2026-03-15')).toEqual({
      nombreDelModulo: 'Libro de compras',
      resumen: null,
      ruta: null,
      hallazgos: [
        {
          codigo: 'mes_partido',
          nivel: 'aviso',
          mensaje:
            'El mes de 03/2026 queda partido: las compras del 1 al 14 no están en el Libro de compras de Arrancar; ' +
            'la declaración de ese mes debe sumarlas.',
          registro: null,
        },
      ],
      cifras: [],
    });
  });

  it('el día 2 el tramo anterior es solo el día 1', async () => {
    expect((await revisar('2026-03-02'))?.hallazgos[0]?.mensaje).toContain('compras del 1 al 1 no');
  });

  it('con una compra anterior avisa en singular, con la fecha de inicio y adónde verla', async () => {
    expect((await revisar('2026-03-01', 1))?.hallazgos).toEqual([
      {
        codigo: 'compras_anteriores_al_inicio',
        nivel: 'aviso',
        mensaje:
          'Hay 1 documento de compra registrado que se emitió antes de la fecha de inicio (01/03/2026). Revise que no ' +
          'esté también en el libro de compras del sistema anterior, para no contarlo dos veces.',
        registro: null,
        destino: { ruta: '/libro-de-compras/documentos', texto: 'Ver los documentos de compra' },
      },
    ]);
  });

  it('con varias las cuenta y, con el mes partido, da los dos avisos', async () => {
    const hallazgos = (await revisar('2026-03-15', 3))?.hallazgos ?? [];

    expect(hallazgos.map((hallazgo) => hallazgo.codigo)).toEqual(['compras_anteriores_al_inicio', 'mes_partido']);
    expect(hallazgos[0]?.mensaje).toContain('Hay 3 documentos de compra registrados que se emitieron');
  });
});
