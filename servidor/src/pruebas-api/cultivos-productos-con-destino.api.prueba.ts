/**
 * Contra PostgreSQL: qué cultivos tienen productos ligados a un destino (MOD-VIS-2) y que un artículo que se
 * inactivó después no impida corregir los demás productos del cultivo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias, usarEntornoApi } from './cultivos.soporte.js';
import { datosDeArticulo, type ReferenciasDeArticulo } from './inventarios.soporte.js';
import { armarEscenarioDeSiembras, type EscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let referencias: ReferenciasDeArticulo;
let maizId = '';
let otroId = '';

const COSECHABLE = { tipoDeInventario: 'producto_terminado', manejaLotes: true };
const principal = (articuloId: string, cambios: Record<string, unknown> = {}) => ({
  articuloId,
  papel: 'principal',
  cuentaEnProduccion: true,
  precioDeReferencia: '300.00',
  ...cambios,
});
const guardar = (cultivoId: string, productos: unknown[]) =>
  escenario.cuenta.propietario.put(`/api/cultivos/cultivos/${cultivoId}/productos`, { productos });
const conDestino = async () =>
  (await escenario.cuenta.propietario.get('/api/cultivos/catalogos')).cuerpo.cultivosConDestino as string[];

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariocondestino');
  referencias = await crearReferencias(escenario.cuenta.propietario);
  maizId = await crearArticuloDe(escenario.cuenta, referencias, COSECHABLE);
  otroId = await crearArticuloDe(escenario.cuenta, referencias, COSECHABLE);
});

describe('productos de cultivo', () => {
  it('solo cuentan como «con destino» los cultivos con algún producto ligado a uno', async () => {
    const { anualId } = escenario;
    expect((await guardar(anualId, [principal(maizId)])).estado).toBe(200);
    expect(await conDestino()).not.toContain(anualId);

    const destino = await escenario.cuenta.propietario.post('/api/cultivos/destinos', {
      nombre: 'Para semilla',
      activo: true,
    });
    await guardar(anualId, [principal(maizId, { destinoId: destino.cuerpo.id })]);

    expect(await conDestino()).toEqual([anualId]);
  });

  it('se corrige un precio aunque otro artículo del cultivo ya esté inactivo, y no se suma uno inactivo', async () => {
    const { anualId } = escenario;
    await guardar(anualId, [principal(maizId)]);
    const inactivar = (id: string) =>
      escenario.cuenta.propietario.put(
        `/api/inventarios/articulos/${id}`,
        datosDeArticulo(referencias, { ...COSECHABLE, activo: false }),
      );
    expect((await inactivar(maizId)).estado).toBe(200);

    const corregido = await guardar(anualId, [principal(maizId, { precioDeReferencia: '325.00' })]);
    expect((await inactivar(otroId)).estado).toBe(200);
    const coproducto = { articuloId: otroId, papel: 'coproducto', precioDeReferencia: '50.00' };
    const agregado = await guardar(anualId, [principal(maizId), { ...coproducto, cuentaEnProduccion: false }]);

    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(agregado.estado, JSON.stringify(agregado.cuerpo)).toBe(400);
    expect(agregado.cuerpo.error.codigo).toBe('articulo_no_es_producto');
  });
});
