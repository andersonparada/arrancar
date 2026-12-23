/**
 * CXC-3: cobros con depósito (nota de crédito en Bancos) y con una nota ligada, el recibo de cobro numerado y los
 * anticipos con su aviso. Las retenciones y el cobro directo están en `cuentas-por-cobrar-cobros-directos.api.prueba.ts`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { conceptoGeneral, saldoDe } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxctres');
});

describe('cobro con depósito y recibo', () => {
  it('registra la nota de crédito en Bancos, rebaja el cargo y numera el recibo con la leyenda', async () => {
    const factura = await e.facturar('1120.00');
    const antes = await saldoDe(e.propietario, e.cuentaBancariaId);
    const respuesta = await e.cobrar({
      forma: 'deposito',
      medio: 'transferencia',
      monto: '1120.00',
      cuentaBancariaId: e.cuentaBancariaId,
      referencia: 'Boleta 5',
      aplicaciones: [{ cargoId: factura.id, monto: '1120.00' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ numeroImpreso: expect.stringMatching(/^RC-\d{6}$/), saldoAFavor: '0.00' });
    expect(await e.documento(factura.id)).toMatchObject({ aplicado: '1120.00', saldo: '0.00' });
    expect(Number(await saldoDe(e.propietario, e.cuentaBancariaId)) - Number(antes)).toBeCloseTo(1120);
    const [nota] = await comoPropietario<{ modulo_de_origen: string; documento_de_origen_id: string }>(
      'select modulo_de_origen, documento_de_origen_id from bancos.movimientos where id = $1',
      [respuesta.cuerpo.movimientoId],
    );
    expect(nota).toEqual({ modulo_de_origen: 'cuentas-por-cobrar', documento_de_origen_id: respuesta.cuerpo.id });
    const recibo = await e.propietario.get(`${RUTA}/cobros/${respuesta.cuerpo.id}/recibo`);
    expect(recibo.cuerpo).toMatchObject({
      numeroImpreso: respuesta.cuerpo.numeroImpreso,
      clienteNombre: 'Distribuidora Quiroa',
      leyenda: 'Este recibo no sustituye la factura.',
      aplicaciones: [expect.objectContaining({ monto: '1120.00' })],
    });
    const [libro] = await comoPropietario<{ tipo: string; autorizacion_fel: string | null }>(
      `select d.tipo, l.autorizacion_fel from cuentas_por_cobrar.documentos d
         join libro_de_ventas.documentos l on l.id = d.documento_id where d.id = $1`,
      [factura.id],
    );
    expect(recibo.cuerpo.aplicaciones[0]).toMatchObject({
      tipo: libro!.tipo,
      autorizacionFel: libro!.autorizacion_fel,
    });
    expect(recibo.cuerpo).toHaveProperty('bancoDelCheque', null);
  });

  it('los recibos siguen un solo correlativo, sin repetir, y la lista los trae', async () => {
    const factura = await e.facturar();
    const cuerpo = {
      forma: 'deposito',
      medio: 'efectivo',
      monto: '100.00',
      cuentaBancariaId: e.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '100.00' }],
    };
    const uno = await e.cobrar(cuerpo);
    const dos = await e.cobrar(cuerpo);
    expect(Number(dos.cuerpo.numero)).toBe(Number(uno.cuerpo.numero) + 1);
    const lista = await e.propietario.get(`${RUTA}/cobros?clienteId=${e.clienteId}&forma=deposito`);
    expect(lista.cuerpo.total).toBeGreaterThanOrEqual(3);
  });

  it('lo que sobra queda a favor y no se puede aplicar más que el saldo ni más que lo cobrado', async () => {
    const factura = await e.facturar('500.00');
    const base = { forma: 'deposito', medio: 'transferencia', cuentaBancariaId: e.cuentaBancariaId };
    const parcial = await e.cobrar({
      ...base,
      monto: '800.00',
      aplicaciones: [{ cargoId: factura.id, monto: '500.00' }],
    });
    expect(parcial.cuerpo).toMatchObject({
      saldoAFavor: '300.00',
      avisos: [expect.stringContaining('Quedan Q300.00')],
    });
    const otra = await e.facturar('500.00');
    const aplicaciones = [{ cargoId: otra.id, monto: '600.00' }];
    expect((await e.cobrar({ ...base, monto: '100.00', aplicaciones })).cuerpo.error.codigo).toBe(
      'aplicacion_excede_el_cobro',
    );
    expect((await e.cobrar({ ...base, monto: '900.00', aplicaciones })).cuerpo.error.codigo).toBe(
      'aplicacion_excede_el_saldo',
    );
    expect(await e.documento(otra.id)).toMatchObject({ aplicado: '0.00' });
  });
});

describe('anticipos', () => {
  const base = () => ({
    forma: 'deposito',
    medio: 'transferencia',
    monto: '300.00',
    cuentaBancariaId: e.cuentaBancariaId,
    claseDelSaldoAFavor: 'cobro',
  });

  it('sin cargos ni clase se rechaza, y sin formas de venta no hay ninguna propuesta', async () => {
    const sinClase = { ...base(), claseDelSaldoAFavor: undefined, anticipo: { naturaleza: 'bien' } };
    expect((await e.cobrar(sinClase)).cuerpo.error.codigo).toBe('clase_del_saldo_obligatoria');
    expect((await e.propietario.get(`${RUTA}/cobros/clase-sugerida`)).cuerpo).toEqual({ claseSugerida: null });
  });

  it('sin cargos pide decir si es un bien o un servicio; el de servicio lleva la fecha pactada y sus dos avisos', async () => {
    expect((await e.cobrar(base())).cuerpo.error.codigo).toBe('anticipo_sin_naturaleza');
    const sinFecha = await e.cobrar({ ...base(), anticipo: { naturaleza: 'servicio' } });
    expect(sinFecha.cuerpo.error.codigo).toBe('fecha_pactada_obligatoria');
    const anticipo = {
      naturaleza: 'servicio',
      referenciaDeContrato: 'Contrato 12',
      fechaPactadaDePrestacion: '2027-02-01',
    };
    const servicio = await e.cobrar({ ...base(), anticipo });
    expect(servicio.estado, JSON.stringify(servicio.cuerpo)).toBe(201);
    expect(servicio.cuerpo.anticipo).toMatchObject({ naturaleza: 'servicio', referenciaDeContrato: 'Contrato 12' });
    expect(servicio.cuerpo.avisos.filter((aviso: string) => aviso.includes('Criterio SAT 1-2023'))).toHaveLength(2);
  });

  it('el recibo de anticipo se identifica por autorización, serie y número y no se repite', async () => {
    const autorizacionFel = crypto.randomUUID();
    const anticipo = {
      naturaleza: 'servicio',
      fechaPactadaDePrestacion: '2027-02-01',
      autorizacionFel,
      serie: 'RA',
      numero: '8',
    };
    const cuerpo = { ...base(), monto: '50.00', anticipo };
    expect((await e.cobrar(cuerpo)).cuerpo.anticipo).toMatchObject({ autorizacionFel, serie: 'RA', numero: '8' });
    expect((await e.cobrar(cuerpo)).cuerpo.error.codigo).toBe('dte_de_anticipo_repetido');
  });
});

describe('cobro con una nota ligada', () => {
  it('usa una nota marcada de Bancos por su monto completo y una nota se liga una sola vez', async () => {
    const factura = await e.facturar('250.00');
    const nota = await e.notaMarcada('250.00');
    const aplicaciones = [{ cargoId: factura.id, monto: '250.00' }];
    const cuerpo = { forma: 'nota_ligada', medio: 'transferencia', movimientoId: nota, aplicaciones };
    const cobro = await e.cobrar(cuerpo);
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    expect(cobro.cuerpo).toMatchObject({ forma: 'nota_ligada', monto: '250.00', movimientoId: nota });
    expect(await e.documento(factura.id)).toMatchObject({ saldo: '0.00' });
    expect((await e.cobrar(cuerpo)).cuerpo.error.codigo).toBe('nota_ya_ligada');
  });

  it('una nota sin marcar o inexistente no se liga', async () => {
    const suelta = await e.propietario.post('/api/bancos/notas', {
      cuentaBancariaId: e.cuentaBancariaId,
      tipo: 'credito',
      fecha: HOY,
      monto: '10.00',
      referencia: null,
      beneficiario: null,
      observaciones: null,
      conceptoId: await conceptoGeneral(e.propietario),
    });
    const anticipo = { anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'cobro' };
    const cuerpo = { forma: 'nota_ligada', medio: 'transferencia', ...anticipo };
    expect((await e.cobrar({ ...cuerpo, movimientoId: suelta.cuerpo.id })).cuerpo.error.codigo).toBe('nota_no_ligable');
    expect((await e.cobrar({ ...cuerpo, movimientoId: crypto.randomUUID() })).cuerpo.error.codigo).toBe(
      'nota_no_ligable',
    );
  });
});
