/**
 * Pasar de promedio a PEPS no pierde el factor que las entradas anteriores traían del promedio (§3.3, §7.5): un flete
 * que llega después del cambio absorbe con lo ya vendido, no con la capa de apertura entera.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional, sacar } from './soporte/escenario-de-notas.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;

const diasDesde = (fecha: string): number =>
  Math.round((new Date(`${HOY}T00:00:00Z`).getTime() - new Date(`${fecha}T00:00:00Z`).getTime()) / 86_400_000);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'metodofactoresapeps');
});

afterAll(() => {
  vi.restoreAllMocks();
});

describe('costo adicional después de pasar de promedio a PEPS', () => {
  it('de promedio a PEPS, sobre una recepción anterior al cambio, conserva el factor que traía del promedio', async () => {
    const propietario = e.cuenta.propietario;
    const articulo = await crearArticulo(propietario, e.referencias);
    const compra = await comprar(e, articulo, { cantidad: '100', costo: 200, dias: diasDesde('2025-12-05') });
    await sacar(e, articulo, { cantidad: '90', dias: diasDesde('2025-12-20') });
    const cambio = await propietario.post('/api/inventarios/metodo-de-costeo/cambiar', {
      metodo: 'peps',
      autorizacionSatNumero: 'SAT-2025-0043',
      autorizacionSatFecha: '2025-03-11',
      motivo: null,
    });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);

    const respuesta = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '30.00', dias: 3 });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [reparto] = await comoPropietario<{ absorbido: string; a_resultados: string }>(
      'select absorbido::text, a_resultados::text from inventarios.repartos_de_costo where documento_id = $1',
      [respuesta.cuerpo.id],
    );
    // Quedan 10 de 100 lb: f = 0.1, no el 1 de la capa de apertura.
    expect(reparto).toEqual({ absorbido: '3.00', a_resultados: '27.00' });
  });
});
