/**
 * ALTA-4: el cliente registrado desde «Venta con factura». El alta devuelve el id del tercero y la venta pide el del
 * papel de cliente, que se lee de la ficha; un NIT que ya tiene otro llega como parecido, con su NIT.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  conFactura,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'ventaclientenuevo');
});

/** Lo mismo que manda la ventana de la venta. */
const alta = (nombres: string, nit: string) => ({
  ...{ tipo: 'individual', nombres, apellidos: null, razonSocial: null, nit, nombreComercial: null, dpi: null },
  ...{ telefono: null, whatsapp: null, correo: null, departamentoCodigo: null, municipioCodigo: null },
  ...{ direccion: null, fotoArchivoId: null, notas: null, activo: true, confirmarDuplicado: false },
  papel: { tipo: 'cliente', clase: 'directo', activo: true, notas: null },
  contactos: [],
});

describe('el cliente registrado desde la venta con factura', () => {
  it('se le vende con el id de su papel de cliente, no con el del tercero', async () => {
    const creado = await e.dueno.post('/api/terceros', alta('Rigoberto Quixtán', '222222-1'));
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);

    const ficha = await e.dueno.get(`/api/terceros/${creado.cuerpo.id}`);
    expect(ficha.cuerpo.cliente.id).not.toBe(creado.cuerpo.id);
    const venta = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { clienteId: ficha.cuerpo.cliente.id }));

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  });

  it('un NIT que ya tiene otro llega como conflicto con ese NIT entre los parecidos', async () => {
    await e.dueno.post('/api/terceros', alta('Petrona Ajú', '333333-7'));

    const { estado, cuerpo } = await e.dueno.post('/api/terceros', alta('Otro Nombre Distinto', '333333-7'));

    expect(estado).toBe(409);
    expect(cuerpo.error.codigo).toBe('conflicto');
    expect(cuerpo.error.detalles.duplicados).toContainEqual(
      expect.objectContaining({ nombreMostrar: 'Petrona Ajú', nit: '3333337' }),
    );
  });
});
