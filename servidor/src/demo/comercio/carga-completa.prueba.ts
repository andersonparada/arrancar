/**
 * A pedido, fuera de la suite común (punto 14): `DEMO_COMPLETA=1 npm run probar:cola -w servidor --
 * src/demo/comercio/carga-completa.prueba.ts`. Carga el comercio entero con una fecha fija y altera un dato.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { CREDENCIALES_SOPORTE } from '../../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargarDemo } from '../carga.js';
import { cargarInstalacionDeLaDemo } from '../instalacion.soporte.js';
import type { ClienteDeDemo, SesionesDeDemo } from '../cliente.js';
import { comprobarComercio } from './comprobar.js';
import { CAJERA_DEL_COMERCIO, DUENO_DEL_COMERCIO } from './datos.js';

const entorno = usarEntornoApi();
const calendario = calendarioDeLaDemo('2026-12-21', '2026-12-21');

describe.skipIf(!process.env['DEMO_COMPLETA'])('la carga completa del comercio', () => {
  let sesiones: SesionesDeDemo;
  let dueno: ClienteDeDemo;

  beforeAll(async () => {
    cargarInstalacionDeLaDemo(calendario);
    const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
    sesiones = await cargarDemo(entorno.app, credenciales, calendario);
    dueno = await sesiones.de(DUENO_DEL_COMERCIO);
  }, 600_000);

  it('pasa la comprobación', async () => {
    await expect(comprobarComercio(dueno, calendario)).resolves.toEqual([]);
  }, 60_000);

  it('con un cobro de más, la comprobación falla y dice qué cifra', async () => {
    const [cuenta] = await dueno.get<{ id: string }[]>('/api/bancos/cuentas-bancarias');
    const { elementos } = await dueno.get<{ elementos: { id: string; clienteId: string; saldo: string }[] }>(
      '/api/cuentas-por-cobrar/documentos?limite=200',
    );
    const cargo = elementos.find((documento) => Number(documento.saldo) > 0)!;
    await dueno.post('/api/cuentas-por-cobrar/cobros', {
      ...{ clienteId: cargo.clienteId, forma: 'deposito', medio: 'transferencia', fecha: calendario.dia },
      ...{ cuentaBancariaId: cuenta!.id, referencia: 'Cobro de más', monto: cargo.saldo },
      ...{ aplicaciones: [{ cargoId: cargo.id, monto: cargo.saldo }], claveDeIdempotencia: randomUUID() },
    });
    const diferencias = await comprobarComercio(dueno, calendario);
    expect(diferencias.join('\n')).toContain('banco más dinero guardado hoy');
  }, 60_000);

  it('la cajera abre el turno de su caja y vende en vivo, sin segunda persona', async () => {
    const cajera = await sesiones.de(CAJERA_DEL_COMERCIO);
    const RUTA = '/api/cuentas-por-cobrar';
    const [caja, ...otras] = (await cajera.get<{ id: string; clase: string }[]>(`${RUTA}/cajas`)).filter(
      ({ clase }) => clase !== 'directa',
    );
    expect(otras).toEqual([]);
    await cajera.post(`${RUTA}/turnos`, { cajaId: caja!.id, fondoInicial: '200.00' });
    const catalogo = async <T>(ruta: string) => dueno.get<T>(`${RUTA}/${ruta}`);
    const formas = await catalogo<{ id: string; nombre: string }[]>('formas');
    const medios = await catalogo<{ id: string; claveDeSistema: string | null }[]>('medios-de-pago');
    const productos = await catalogo<{ id: string; codigo: string }[]>('productos');
    await cajera.post(`${RUTA}/ventas`, {
      ...{ cajaId: caja!.id, formaId: formas.find(({ nombre }) => nombre === 'Mostrador')!.id, condicion: 'contado' },
      ...{ claveDeIdempotencia: randomUUID(), clienteId: null, motivoDeControl: 'pendiente_de_fel' },
      lineas: [{ productoId: productos.find(({ codigo }) => codigo === 'CEM')!.id, cantidad: '2' }],
      pagos: [{ medioId: medios.find((medio) => medio.claveDeSistema === 'efectivo')!.id, monto: '190.00' }],
    });
  }, 60_000);
});
