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

const entorno = usarEntornoApi();
const calendario = calendarioDeLaDemo('2026-12-21', '2026-12-21');

interface Partida {
  id: string;
  glosa: string;
  fecha: string;
}

describe.skipIf(!process.env['DEMO_COMPLETA'])('la carga completa de la oficina', () => {
  let contadora: ClienteDeDemo;

  beforeAll(async () => {
    cargarInstalacionDeLaDemo(calendario);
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

  it('sin la partida de ventas de un mes, falla y dice que las ventas no cuadran', async () => {
    await enLaEmpresaA();
    const { elementos } = await contadora.get<{ elementos: Partida[] }>('/api/contabilidad/partidas?limite=200');
    const ventas = elementos.find(({ glosa }) => glosa === `Ventas de ${calendario.mesesCompletos[3]}`)!;
    await contadora.post(`/api/contabilidad/partidas/${ventas.id}/anular`, {
      ...{ motivo: 'Dato alterado de la prueba', fecha: ventas.fecha },
    });
    const diferencias = await comprobarOficina(contadora, calendario);
    expect(diferencias.join('\n')).toContain(`${EMPRESA_A.nombre}: Ventas al`);
  }, 60_000);
});
