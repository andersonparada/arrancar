/** VCJ-9: el límite de registros sin guardar, que impide tantear totales, y lo que ve otra cuenta. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as LIBRO,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';
import { conFactura, prepararConFactura, REGISTRAR_CON_FACTURA } from './ventas-con-factura.soporte.js';
import type { EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { conceptoDelMaiz, facturaDeUnQuintal, unQuintal } from './ventas-ligadas.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
let otra: EscenarioDeVentas;
let conceptoId: string;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ligalimite');
  conceptoId = await conceptoDelMaiz(e);
  // Desde otra dirección: los inicios de sesión del archivo pasan el límite de diez por minuto.
  const desdeOtroLado = { ...entorno, nuevoCliente: () => new ClienteApi(entorno.app, '10.0.0.9') };
  otra = await prepararEscenarioDeVentas(desdeOtroLado, 'ligaajena', [
    'terceros',
    'libro-de-compras',
    'libro-de-ventas',
    'cuentas-por-cobrar',
  ]);
});

describe('otra cuenta', () => {
  it('no ve la venta y ligar su id responde «no encontrado»', async () => {
    const venta = await unQuintal(e);
    const { propietario } = otra.cuenta;

    const lista = await propietario.get(`${LIBRO}/ventas-por-ligar?fecha=${HOY}`);
    const ligar = await propietario.post(LIBRO, {
      ...facturaDeUnQuintal(e, otra.conceptoId, { ventasAnotadas: [venta.id] }),
      clienteId: otra.clienteId,
    });

    expect(lista.cuerpo.ventas).toEqual([]);
    expect(ligar.estado, JSON.stringify(ligar.cuerpo)).toBe(404);
  });
});

describe('tantear totales', () => {
  it('lo guardado no cuenta; lo que no se guarda sí, sumando las dos rutas, hasta responder 429', async () => {
    for (let i = 0; i < 35; i += 1) {
      const guardada = await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId, { esOtraVenta: true }));
      expect(guardada.estado, JSON.stringify(guardada.cuerpo)).toBe(201);
    }
    await unQuintal(e);
    const estados: number[] = [];
    for (let i = 0; i < 15; i += 1) {
      estados.push((await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId))).estado);
      const pedido = conFactura(e, { total: '112.00' });
      estados.push((await e.dueno.post(REGISTRAR_CON_FACTURA, pedido)).estado);
    }
    expect(estados).not.toContain(429);

    const pasada = await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId));
    const alVender = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { total: '112.00' }));

    expect([pasada.estado, alVender.estado]).toEqual([429, 429]);
    expect(pasada.cuerpo.error.codigo).toBe('demasiados_registros_de_facturas');
    const rastro = await comoPropietario(
      `select 1 from core.auditoria where accion = 'limite_superado'
         and recurso = 'libro-de-ventas.registros-de-facturas' and empresa_id = $1`,
      [e.cuenta.empresaId],
    );
    expect(rastro).toHaveLength(1);
  });
});
