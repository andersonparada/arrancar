/**
 * A pedido, fuera de la suite común (punto 14): `DEMO_COMPLETA=1 npm run probar:cola -w servidor --
 * src/demo/oficina/carga-completa.prueba.ts`. Carga la demo entera con una fecha fija y altera dos datos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CREDENCIALES_SOPORTE } from '../../pruebas-api/soporte/base-datos-de-prueba.js';
import { usarEntornoApi } from '../../pruebas-api/soporte/entorno-api.js';
import { calendarioDeLaDemo } from '../calendario.js';
import { cargarDemo } from '../carga.js';
import type { ClienteDeDemo } from '../cliente.js';
import { cargarInstalacionDeLaDemo } from '../instalacion.soporte.js';
import { empresasDeLaOficina } from './cargar.js';
import { comprobarOficina } from './comprobar.js';
import { CONTADORA, EMPRESA_A } from './datos.js';
import { activar } from './empresa.js';
import { planDeLaOficina } from './plan.js';

const entorno = usarEntornoApi();
const calendario = calendarioDeLaDemo('2026-12-21', '2026-12-21');

describe.skipIf(!process.env['DEMO_COMPLETA'])('la carga completa de la oficina', () => {
  let contadora: ClienteDeDemo;

  beforeAll(async () => {
    cargarInstalacionDeLaDemo();
    const credenciales = { soporte: CREDENCIALES_SOPORTE, contrasena: 'contrasena-de-la-demo' };
    const sesiones = await cargarDemo(entorno.app, credenciales, calendario);
    contadora = await sesiones.de(CONTADORA);
  }, 600_000);

  const enLaEmpresaA = async (): Promise<void> => {
    const empresas = await empresasDeLaOficina(contadora);
    await activar(contadora, empresas.get(EMPRESA_A.nombre)!.id);
  };

  it('pasa la comprobación', async () => {
    await expect(comprobarOficina(contadora, calendario)).resolves.toEqual([]);
  }, 60_000);

  it('con un cobro de más, la comprobación falla y dice qué cifra', async () => {
    await enLaEmpresaA();
    const [cuenta] = await contadora.get<{ id: string }[]>('/api/bancos/cuentas-bancarias');
    const conceptos = await contadora.get<{ id: string; nombre: string }[]>('/api/bancos/conceptos');
    await contadora.post('/api/bancos/notas', {
      ...{ cuentaBancariaId: cuenta!.id, tipo: 'credito', fecha: calendario.dia, monto: '100.00' },
      ...{ referencia: 'Cobro de más', beneficiario: null, observaciones: null },
      conceptoId: conceptos.find(({ nombre }) => nombre === 'Cobro a clientes')!.id,
    });
    const diferencias = await comprobarOficina(contadora, calendario);
    expect(diferencias.join('\n')).toContain(`${EMPRESA_A.nombre}: banco en libros hoy`);
  }, 60_000);

  it('con una factura del último mes anulada, falla y dice que las ventas no cuadran', async () => {
    await enLaEmpresaA();
    const { meses } = planDeLaOficina(calendario, EMPRESA_A);
    const { desde, hasta } = meses[meses.length - 1]!;
    const { elementos } = await contadora.get<{ elementos: { id: string }[] }>(
      `/api/libro-de-ventas/documentos?periodo=${desde}`,
    );
    await contadora.post(`/api/libro-de-ventas/documentos/${elementos[0]!.id}/anular`, {
      ...{ causa: 'fel_anulada_en_la_sat', fechaDeAnulacion: hasta, motivo: 'Dato alterado de la prueba' },
    });
    const diferencias = await comprobarOficina(contadora, calendario);
    expect(diferencias.join('\n')).toContain(`${EMPRESA_A.nombre}: Ventas al`);
  }, 60_000);
});
