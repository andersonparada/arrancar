import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { ConteosDeArticulos } from '../../puertos/conteos-de-articulos.js';
import { RevisarArticulosYaContados } from './revisar-articulos-ya-contados.js';

const operador: Operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u', esSuperacceso: false };
const datos = {
  ...{ fechaDelLote: '2026-03-01', anotadoEn: '2026-03-01T00:00:00.000Z', bodegaDelLote: 'b' },
  ...{ articulos: [{ articuloId: 'a', sentido: 0 as const }], ajustesDelLote: [] },
};

/** El conteo solo se ve cuando la comprobación abre todas las bodegas. */
function armar() {
  const unidad = new UnidadDeTrabajoEnMemoria();
  let abierto = false;
  unidad.ejecutarEnOtraCuenta = async (_contexto, trabajo) => {
    abierto = true;
    try {
      return await trabajo();
    } finally {
      abierto = false;
    }
  };
  const conteos: ConteosDeArticulos = {
    bloquearTodasLasBodegas: async () => {},
    conteoQueImpide: async () => (abierto ? { numero: 7, estado: 'cerrado', articulo: 'Lomos' } : null),
    anuladosConCantidades: async () => [],
    tieneAjustes: async () => false,
    facturadosDespuesDe: async () => [],
  };
  return new RevisarArticulosYaContados({ unidadDeTrabajo: unidad, conteos });
}

describe('RevisarArticulosYaContados', () => {
  it('al anular mira también las bodegas que no ve, sin decir qué conteo es', async () => {
    const intento = armar().ejecutar(operador, { ...datos, bloquear: true });

    await expect(intento).rejects.toMatchObject({ codigo: 'articulo_ya_contado' });
    await expect(armar().ejecutar(operador, { ...datos, bloquear: true })).rejects.not.toThrow(/n\.º 7/);
  });

  it('al pedir solo mira lo que ve', async () => {
    await expect(armar().ejecutar(operador, { ...datos, bloquear: false })).resolves.toMatchObject({
      conteosAnulados: [],
    });
  });
});
