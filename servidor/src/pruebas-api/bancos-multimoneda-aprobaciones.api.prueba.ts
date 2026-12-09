/**
 * MM-B2b: el umbral de las aprobaciones se compara en quetzales (el equivalente al tipo de la fecha) y una cuenta con
 * solicitudes pendientes no cambia de moneda.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { BancosEnDolares, HOY } from './soporte/bancos-en-dolares.js';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();
let e: BancosEnDolares;

beforeAll(async () => {
  e = await BancosEnDolares.preparar(entorno, 'bmap');
  await fijarAprobaciones(entorno, e.con.empresaId, {
    ...SIN_APROBACIONES,
    notas_de_debito: true,
    cheques: true,
    niveles: NIVELES_DE_PRUEBA,
  });
});

afterAll(() => e?.limpiar());

const comunes = { fecha: HOY, referencia: null, observaciones: null };

const nota = (cuentaBancariaId: string, monto: string, beneficiario: string) => ({
  ...comunes,
  cuentaBancariaId,
  tipo: 'debito',
  monto,
  beneficiario,
  conceptoId: e.conceptoId,
});

const solicitudDeNota = (cuentaBancariaId: string, monto: string, beneficiario: string) => ({
  ...nota(cuentaBancariaId, monto, beneficiario),
  tipo: 'nota_de_debito',
});

describe('el umbral en quetzales', () => {
  it('US$30 (Q225) no pide aprobación y US$40 (Q300) sí, aunque en dólares ninguno llega a 250', async () => {
    const cuenta = await e.cuentaConDolares();

    const debajo = await e.propietario.post('/api/bancos/notas', nota(cuenta.id, '30.00', 'Proveedor uno'));
    expect(debajo.estado, JSON.stringify(debajo.cuerpo)).toBe(201);

    const encima = await e.propietario.post('/api/bancos/notas', nota(cuenta.id, '40.00', 'Proveedor dos'));
    expect(encima.estado).toBe(409);
    expect(encima.cuerpo.error.codigo).toBe('requiere_aprobacion');
  });

  it('la solicitud guarda el equivalente y la suma de lo pedido al mismo beneficiario va en quetzales', async () => {
    const cuenta = await e.cuentaConDolares();
    const primera = await e.propietario.post('/api/bancos/solicitudes', solicitudDeNota(cuenta.id, '40.00', 'Suma Q'));
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    expect(primera.cuerpo).toMatchObject({
      monto: '40.00',
      montoEnQuetzales: '300.00',
      acumuladoAlSolicitar: '300.00',
    });

    const segunda = await e.propietario.post('/api/bancos/solicitudes', solicitudDeNota(cuenta.id, '10.00', 'Suma Q'));
    expect(segunda.estado, JSON.stringify(segunda.cuerpo)).toBe(201);
    expect(segunda.cuerpo).toMatchObject({ montoEnQuetzales: '75.00', acumuladoAlSolicitar: '375.00' });
  });
});

describe('cambiar la moneda con solicitudes pendientes', () => {
  it('una solicitud pendiente detiene el cambio con su propio código y cancelarla lo libera', async () => {
    const { id, chequeraId } = await e.cuentaEn('GTQ');
    const solicitud = await e.propietario.post('/api/bancos/solicitudes', {
      ...comunes,
      tipo: 'cheque',
      chequeraId,
      monto: '300.00',
      beneficiario: 'Sin movimientos',
      conceptoId: e.conceptoId,
    });
    expect(solicitud.estado, JSON.stringify(solicitud.cuerpo)).toBe(201);

    const actual = await e.cuentaDe(id);
    const cambio = await e.propietario.put(`/api/bancos/cuentas-bancarias/${id}`, { ...actual, moneda: 'USD' });
    expect(cambio.estado).toBe(409);
    expect(cambio.cuerpo.error.codigo).toBe('moneda_de_cuenta_con_solicitudes_pendientes');

    const ruta = `/api/bancos/solicitudes/${solicitud.cuerpo.id as string}/cancelar`;
    const cancelada = await e.propietario.post(ruta, { motivo: 'Ya no se necesita' });
    expect(cancelada.estado, JSON.stringify(cancelada.cuerpo)).toBe(200);
    const libre = await e.propietario.put(`/api/bancos/cuentas-bancarias/${id}`, { ...actual, moneda: 'USD' });
    expect(libre.estado, JSON.stringify(libre.cuerpo)).toBe(200);
  });
});
