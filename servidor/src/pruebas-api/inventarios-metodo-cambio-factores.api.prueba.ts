/**
 * Pasar de PEPS a promedio no pierde el factor de las entradas anteriores (§3.3, §7.5): el flete que llega después del
 * cambio y se reparte sobre una recepción de antes de él se puede registrar, y absorbe lo que queda de esa capa.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, haceDias, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearArticulo, kardexDe } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional, sacar } from './soporte/escenario-de-notas.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;

const diasDesde = (fecha: string): number =>
  Math.round((new Date(`${HOY}T00:00:00Z`).getTime() - new Date(`${fecha}T00:00:00Z`).getTime()) / 86_400_000);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'metodofactores');
});

afterAll(() => {
  vi.restoreAllMocks();
});

describe('costo adicional después de pasar de PEPS a promedio', () => {
  it('sobre una recepción de diciembre de 2025 absorbe con lo que queda de su capa', async () => {
    const propietario = e.cuenta.propietario;
    expect((await propietario.post('/api/inventarios/metodo-de-costeo', { metodo: 'peps' })).estado).toBe(200);
    const articulo = await crearArticulo(propietario, e.referencias);
    const compra = await comprar(e, articulo, { cantidad: '100', costo: 200, dias: diasDesde('2025-12-10') });
    await sacar(e, articulo, { cantidad: '40', dias: 8 });
    const cambio = await propietario.post('/api/inventarios/metodo-de-costeo/cambiar', {
      metodo: 'promedio_ponderado',
      autorizacionSatNumero: 'SAT-2025-0042',
      autorizacionSatFecha: '2025-03-10',
      motivo: null,
    });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);

    const respuesta = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '30.00', dias: 3 });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [reparto] = await comoPropietario<{ absorbido: string; a_resultados: string }>(
      'select absorbido::text, a_resultados::text from inventarios.repartos_de_costo where documento_id = $1',
      [respuesta.cuerpo.id],
    );
    expect(reparto).toEqual({ absorbido: '18.00', a_resultados: '12.00' });
    const kardex = await kardexDe(propietario, articulo);
    expect(kardex.renglones.at(-1)).toMatchObject({ saldoCantidad: '60.0000', saldoValor: '138.00' });
    expect(haceDias(3) > '2026-01-01').toBe(true);
  });
});
