/** COMP-1, restos de la revisión: saldos, concurrencia, permisos y lo que la base no permite. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { comoPropietario, sinDisparador } from './soporte/consultas-de-propietario.js';
import { saldarDiferencia, reaplicarPago } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  EscenarioDeCompensaciones,
  exito,
  publicarPermisosDeCompensar,
  RUTA_DE_COMPENSACIONES as RUTA,
} from './soporte/escenario-de-compensaciones.js';
import { sinModulo } from './soporte/sin-modulo.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCompensaciones;

afterAll(() => publicarPermisosDeCompensar(false));

beforeAll(async () => {
  publicarPermisosDeCompensar();
  e = await EscenarioDeCompensaciones.preparar(entorno, 'compensarrestos');
});

const pares = async (total = '1120.00') => [await e.porCobrar(total), await e.porPagar(total)] as const;

const cuerpoDe = (cobrar: string, pagar: string, monto: string) => e.cuerpo([[cobrar, monto]], [[pagar, monto]]);

const compensada = async (total = '1120.00') => {
  const [cobrar, pagar] = await pares(total);
  const hecha = exito(await e.compensar(cuerpoDe(cobrar, pagar, total)), 201);
  const [fila] = await comoPropietario<{ cobro_id: string; pago_id: string; contrasena: string }>(
    `select cobro_id, pago_id, contrasena_creada_id as contrasena
       from cuentas_por_cobrar.compensaciones where id = $1`,
    [hecha.id],
  );
  return { id: hecha.id as string, cobrar, pagar, ...fila! };
};

const contrasenaDe = async (id: string) =>
  (await comoPropietario<{ estado: string }>('select estado from cuentas_por_pagar.contrasenas where id = $1', [id]))[0]
    ?.estado;

const codigos = (respuestas: { estado: number; cuerpo: any }[]) =>
  respuestas.map(({ estado, cuerpo }) => (estado < 300 ? 'hecho' : (cuerpo.error.codigo as string))).sort();

describe('a la vez', () => {
  it('el doble toque guarda una sola y dos anulaciones anulan una sola vez', async () => {
    const [cobrar, pagar] = await pares();
    const cuerpo = cuerpoDe(cobrar, pagar, '1120.00');
    const [una, otra] = await Promise.all([e.compensar(cuerpo), e.compensar(cuerpo)]);
    expect(exito(una, 201).id).toBe(exito(otra, 201).id);
    const anulaciones = await Promise.all([e.anular(una.cuerpo.id), e.anular(una.cuerpo.id)]);
    expect(codigos(anulaciones)).toEqual(['compensacion_ya_anulada', 'hecho']);
    expect(await e.saldoPorCobrar(cobrar)).toBe('1120.00');
    expect(await e.saldoPorPagar(pagar)).toBe('1120.00');
  });

  it('dos compensaciones de los mismos cargos no rebajan más que el saldo', async () => {
    const [cobrar, pagar] = await pares();
    const dos = await Promise.all([1, 2].map(() => e.compensar(cuerpoDe(cobrar, pagar, '700.00'))));
    expect(codigos(dos).filter((codigo) => codigo === 'hecho')).toHaveLength(1);
    expect(await e.saldoPorCobrar(cobrar)).toBe('420.00');
    expect(await e.saldoPorPagar(pagar)).toBe('420.00');
  });

  it('contra un cobro del mismo cargo, solo cabe uno', async () => {
    const [cobrar, pagar] = await pares();
    const cobro = e.cobros.cobrar({
      forma: 'directo',
      medio: 'transferencia',
      referencia: 'T-9',
      monto: '700.00',
      aplicaciones: [{ cargoId: cobrar, monto: '700.00' }],
    });
    const [compensar, cobrado] = await Promise.all([e.compensar(cuerpoDe(cobrar, pagar, '700.00')), cobro]);
    expect([compensar, cobrado].filter(({ estado }) => estado < 300)).toHaveLength(1);
    expect(await e.saldoPorCobrar(cobrar)).toBe('420.00');
    expect(await e.saldoPorPagar(pagar)).toBe(compensar.estado < 300 ? '420.00' : '1120.00');
  });

  it('contra la anulación de la factura, o queda compensada y viva o anulada y sin compensar', async () => {
    const factura = await e.cobros.facturar('224.00');
    const pagar = await e.porPagar('224.00');
    const [compensar, anular] = await Promise.all([
      e.compensar(cuerpoDe(factura.id, pagar, '224.00')),
      e.propietario.post(`/api/libro-de-ventas/documentos/${factura.libro}/anular`, {
        causa: 'error_de_captura',
        motivo: 'a la vez',
      }),
    ]);
    expect([compensar, anular].filter(({ estado }) => estado < 300)).toHaveLength(1);
    expect(await e.saldoPorPagar(pagar)).toBe(compensar.estado < 300 ? '0.00' : '224.00');
  });
});

describe('ninguna mitad se toca sola', () => {
  it('ni reaplicando ni saldando diferencias, y los reportes de recibos no la cuentan', async () => {
    const hecha = await compensada();
    const reaplicar = await reaplicarPago(e.propietario, hecha.pago_id, {
      motivo: 'por un lado',
      aplicaciones: [{ cargoId: hecha.pagar, monto: '1120.00' }],
    });
    const diferencia = await saldarDiferencia(e.propietario, hecha.pago_id, { cargoId: hecha.pagar, monto: '0.01' });
    expect(reaplicar.cuerpo.error?.codigo, JSON.stringify(reaplicar.cuerpo)).toBe('pago_de_compensacion');
    expect(diferencia.cuerpo.error?.codigo, JSON.stringify(diferencia.cuerpo)).toBe('pago_de_compensacion');
    const lista = exito(await e.propietario.get('/api/cuentas-por-cobrar/cobros?forma=compensacion'));
    expect(lista.filas.map(({ id }: { id: string }) => id)).toContain(hecha.cobro_id);
    exito(await e.anular(hecha.id));
    const rango = `desde=${HOY}&hasta=${HOY}`;
    const anulados = exito(await e.propietario.get(`/api/cuentas-por-cobrar/reportes/recibos-anulados?${rango}`));
    expect(JSON.stringify(anulados)).not.toContain('compensacion');
  });

  it('la factura compensada queda procesada en Libro de ventas y al anular vuelve a pendiente', async () => {
    const factura = await e.cobros.facturar('224.00');
    const procesado = async () => {
      const cuerpo = exito(await e.propietario.get(`/api/libro-de-ventas/documentos/${factura.libro}`));
      return (cuerpo.documento ?? cuerpo).procesado as boolean;
    };
    const hecha = exito(await e.compensar(cuerpoDe(factura.id, await e.porPagar('224.00'), '224.00')), 201);
    expect(await procesado()).toBe(true);
    exito(await e.anular(hecha.id));
    expect(await procesado()).toBe(false);
  });

  it('anular la factura desde Libro de ventas manda a Compensaciones', async () => {
    const factura = await e.cobros.facturar('224.00');
    const pagar = await e.porPagar('224.00');
    exito(await e.compensar(cuerpoDe(factura.id, pagar, '224.00')), 201);
    const anulada = await e.propietario.post(`/api/libro-de-ventas/documentos/${factura.libro}/anular`, {
      causa: 'error_de_captura',
      motivo: 'por un lado',
    });
    expect(anulada.cuerpo.error, JSON.stringify(anulada.cuerpo)).toMatchObject({ codigo: 'cobro_de_compensacion' });
    expect(anulada.cuerpo.error.mensaje).toContain('Anúlela desde Compensaciones');
  });
});

describe('la contraseña que creó', () => {
  it('no se anula si ya se imprimió o si le sumaron documentos, y avisa', async () => {
    const impresa = await compensada();
    exito(await e.propietario.post(`/api/cuentas-por-pagar/contrasenas/${impresa.contrasena}/impresiones`, {}));
    const ampliada = await compensada();
    const otro = await e.porPagar('112.00');
    const ruta = `/api/cuentas-por-pagar/contrasenas/${ampliada.contrasena}/documentos`;
    exito(await e.propietario.post(ruta, { documentos: [otro] }));
    for (const [hecha, porque] of [
      [impresa, 'ya se imprimió'],
      [ampliada, 'sus documentos cambiaron'],
    ] as const) {
      const anulada = exito(await e.anular(hecha.id));
      expect(anulada.avisos.join(' ')).toContain(porque);
      expect(await contrasenaDe(hecha.contrasena)).toBe('vigente');
      expect(await e.saldoPorPagar(hecha.pagar)).toBe('1120.00');
    }
  });

  it('si el documento ya estaba en una, se usa esa y al anular sigue vigente', async () => {
    const [cobrar, pagar] = await pares();
    const contrasena = exito(
      await e.propietario.post('/api/cuentas-por-pagar/contrasenas', {
        proveedorId: e.proveedorId,
        fecha: HOY,
        fechaDePago: HOY,
        documentos: [pagar],
      }),
      201,
    );
    const hecha = exito(await e.compensar(cuerpoDe(cobrar, pagar, '1120.00')), 201);
    exito(await e.anular(hecha.id));
    expect(await contrasenaDe(contrasena.id)).toBe('vigente');
  });
});

describe('módulos, empresa y base', () => {
  it('sin Cuentas por pagar no se ofrece compensar ni anular', async () => {
    const hecha = await compensada();
    const [cobrar, pagar] = await pares();
    const { cuentaId } = e.cobros.escenario.cuenta;
    await sinModulo({ entorno, cuentaId, modulo: 'cuentas-por-pagar' }, async () => {
      expect((await e.compensar(cuerpoDe(cobrar, pagar, '1.00'))).estado).toBe(403);
      expect((await e.anular(hecha.id)).estado).toBe(403);
      exito(await e.propietario.get(`${RUTA}/${hecha.id}`));
    });
    exito(await e.anular(hecha.id));
  });

  it('otra empresa no la ve ni compensa sus documentos', async () => {
    const hecha = await compensada();
    const [cobrar] = await pares();
    const ajena = await EscenarioDeCompensaciones.preparar(entorno, 'compensarajena');
    expect((await ajena.propietario.get(`${RUTA}/${hecha.id}`)).estado).toBe(404);
    expect((await ajena.anular(hecha.id)).estado).toBe(404);
    const suyo = await ajena.porPagar();
    const intento = await ajena.compensar(ajena.cuerpo([[cobrar, '1.00']], [[suyo, '1.00']]));
    expect(intento.estado).toBeGreaterThanOrEqual(400);
    expect(intento.estado).toBeLessThan(500);
  });

  it('la aplicación no la borra, y la base no admite un cliente y un proveedor distintos', async () => {
    const hecha = await compensada();
    const app = new pg.Client({ connectionString: configuracion.DATABASE_URL });
    await app.connect();
    try {
      await app.query(`select set_config('app.empresa_id', $1, false)`, [e.cobros.escenario.cuenta.empresaId]);
      const borrar = app.query('delete from cuentas_por_cobrar.compensaciones where id = $1', [hecha.id]);
      await expect(borrar).rejects.toThrow(/permis|denied/i);
      const cambiar = app.query("update cuentas_por_cobrar.cobros set forma = 'directo' where id = $1", [
        hecha.cobro_id,
      ]);
      await expect(cambiar).rejects.toThrow(/permis|denied/i);
    } finally {
      await app.end();
    }
    const otroTercero = sinDisparador('cuentas_por_cobrar.compensaciones', 'compensaciones_columnas_fijas', () =>
      comoPropietario('update cuentas_por_cobrar.compensaciones set tercero_id = gen_random_uuid() where id = $1', [
        hecha.id,
      ]),
    );
    await expect(otroTercero).rejects.toThrow(/foreign key|llave for/i);
  });
});

describe('quien autorizó la compra', () => {
  it('con la aprobación de Bancos para notas de débito, no la compensa él mismo', async () => {
    const [cobrar, pagar] = await pares();
    const { empresaId } = e.cobros.escenario.cuenta;
    const niveles = { niveles: NIVELES_DE_PRUEBA, notas_de_debito: true };
    await fijarAprobaciones(entorno, empresaId, { ...SIN_APROBACIONES, ...niveles });
    const intento = await e.compensar(cuerpoDe(cobrar, pagar, '1120.00'));
    await fijarAprobaciones(entorno, empresaId, SIN_APROBACIONES);
    expect(intento.cuerpo.error?.codigo, JSON.stringify(intento.cuerpo)).toBe('autorizador_no_paga');
    expect(await e.saldoPorCobrar(cobrar)).toBe('1120.00');
  });
});
