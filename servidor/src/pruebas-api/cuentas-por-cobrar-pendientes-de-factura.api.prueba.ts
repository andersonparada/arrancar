/**
 * D3, régimen general: «Ventas pendientes de factura» cuadra con la cuenta de «IVA pendiente de documentar», el cierre
 * del mes avisa sin bloquear y el reporte respeta las cajas, el permiso de exportar y Contabilidad apagada.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
import { RUTA_DOCUMENTOS_DE_VENTA as LIBRO } from './soporte/escenario-de-ventas.js';
import { prepararConFactura, type EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { conceptoDelMaiz, facturaDeUnQuintal, sofiaEnOtraCaja, unQuintal } from './ventas-ligadas.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const REPORTE = '/api/cuentas-por-cobrar/reportes/ventas-pendientes-de-factura';
const [anio, mes] = [Number(HOY.slice(0, 4)), Number(HOY.slice(5, 7))];
let e: EscenarioConFactura;

interface Reporte {
  totales: { clave: string; valor: string }[];
  notas: string[];
  secciones: { clave: string; filas: Record<string, string>[] }[];
}

const totales = (reporte: Reporte) => Object.fromEntries(reporte.totales.map(({ clave, valor }) => [clave, valor]));

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'pendientesdefactura', ['contabilidad']);
  await iniciarContabilidadDeVentas(e.cuenta, [
    ['clientes', null],
    ['caja_de_ventas', null],
    ['ingresos_por_ventas', null],
    ['iva_pendiente_de_documentar', null],
    ['iva_debito_fiscal', null],
  ]);
  await unQuintal(e);
  await unQuintal(e, { fiado: true });
  const ligada = await unQuintal(e);
  const conceptoId = await conceptoDelMaiz(e);
  const factura = await e.dueno.post(LIBRO, facturaDeUnQuintal(e, conceptoId, { ventasAnotadas: [ligada.id] }));
  expect(factura.estado, JSON.stringify(factura.cuerpo)).toBe(201);
});

describe('el reporte de ventas pendientes de factura', () => {
  it('lista lo que sigue sin factura y cuadra con la cuenta', async () => {
    const respuesta = await e.cuenta.propietario.get(`${REPORTE}?hasta=${HOY}`);
    const reporte = respuesta.cuerpo as Reporte;

    expect(respuesta.estado, JSON.stringify(reporte)).toBe(200);
    expect(reporte.secciones[0]?.filas.map(({ pendiente, estado }) => [pendiente, estado])).toEqual([
      ['12.00', 'Sin factura'],
      ['12.00', 'Sin factura'],
    ]);
    expect(totales(reporte)).toEqual({
      ...{ iva: '24.00', falta: '24.00' },
      ...{ segunVentas: '24.00', segunContabilidad: '24.00' },
    });
    expect(reporte.notas).toContain('Coinciden.');
  });

  it('a una fecha anterior no había nada', async () => {
    const reporte = (await e.cuenta.propietario.get(`${REPORTE}?hasta=${anio - 1}-12-31`)).cuerpo as Reporte;

    expect(totales(reporte)).toMatchObject({ iva: '0.00', segunContabilidad: '0.00' });
    expect(reporte.notas).toContain('No hay ventas pendientes de factura a esa fecha.');
  });

  it('se baja a Excel', async () => {
    const excel = await e.cuenta.propietario.get(`${REPORTE}/exportar?hasta=${HOY}`);

    expect(excel.estado).toBe(200);
    expect((await filasDeExcel(excel.cuerpo as Buffer)).length).toBeGreaterThan(2);
  });

  // Va con la misma persona: otro inicio de sesión pasa el límite de diez por minuto del archivo.
  it('respeta las cajas que no se ven y el permiso de exportar', async () => {
    const permisos = [`${P}.reportes-de-ventas.ver`, `${P}.reportes-de-ventas.ver-control`];
    const { cliente } = await sofiaEnOtraCaja(e, permisos);

    const reporte = (await cliente.get(`${REPORTE}?hasta=${HOY}`)).cuerpo as Reporte;

    expect(reporte.secciones[0]?.filas).toEqual([]);
    expect(totales(reporte).segunContabilidad).toBeUndefined();
    expect(reporte.notas.join(' ')).toContain('Para compararlas con Contabilidad hay que ver todas');
    expect((await cliente.get(`${REPORTE}/exportar?hasta=${HOY}`)).estado).toBe(403);
  });
});

describe('el cierre del mes', () => {
  it('avisa de las ventas sin factura, solo como aviso', async () => {
    const revision = await revisar(e.cuenta.propietario, mes, anio);
    const avisos = (revision.hallazgos as { codigo: string; mensaje: string; nivel: string }[]).filter(({ codigo }) =>
      codigo.includes('sin_factura'),
    );

    expect(avisos.map(({ codigo, nivel }) => [codigo, nivel])).toEqual([['ventas_sin_factura_al_cierre', 'aviso']]);
    expect(avisos[0]?.mensaje).toContain('2 ventas entregadas hasta el');
    expect(avisos[0]?.mensaje).toContain('IVA de esas ventas: Q 24.00.');
  });
});
