/** FEL-C8: lo que las pantallas leen de una venta con factura electrónica, (sin ella: ver la prueba de las formas). */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { MotorDePrueba, vaciarSolicitudes } from './facturacion-fel-motor.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  FORMAS_CON_CERTIFICADOR,
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { crearPersona, darCaja } from './ventas-vcj8.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const MOSTRADOR = `/api/${P}/mostrador`;
const EXENCIONES = `/api/${P}/productos/escenarios-de-exencion`;
const BANDEJA = '/api/facturacion-fel/solicitudes';

const entorno = usarEntornoApi();
let e: EscenarioConCertificador;

beforeAll(async () => {
  await vaciarSolicitudes();
  e = await prepararConCertificador(entorno, 'facturaenpantalla');
});

async function trabajar(): Promise<void> {
  const motor = new MotorDePrueba();
  const { dueno } = dependenciasDelMotor(dependenciasCompartidas(), () => undefined);
  await motor.vuelta({ dueno });
  await motor.vuelta({ dueno });
}

const vender = async () => {
  const respuesta = await venderCertificada(e);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string };
};

const facturaDe = (ventaId: string) => `${MOSTRADOR}/ventas/${ventaId}/factura-electronica`;

describe('lo que leen el mostrador, la ficha y la bandeja', () => {
  it('el mostrador ofrece las formas con certificador como formales', async () => {
    const { cuerpo } = await e.dueno.get(MOSTRADOR);
    const forma = cuerpo.formas.find((una: { id: string }) => una.id === e.formaFacturaId);

    expect(forma, JSON.stringify(cuerpo.formas)).toMatchObject({ clase: 'formal', certificador: true });
    const cambiaria = cuerpo.formas.find((una: { id: string }) => una.id === e.formaCambiariaId);
    expect(cambiaria.soloAlCredito).toBe(true);
  });

  it('pasa de certificando a certificada, con PDF y XML que dicen que son de práctica', async () => {
    const venta = await vender();
    const antes = await e.dueno.get(facturaDe(venta.id));
    await trabajar();
    const despues = await e.dueno.get(facturaDe(venta.id));
    const pdf = await e.dueno.get(`${facturaDe(venta.id)}/pdf`);
    const ficha = await e.dueno.get(`${VENTAS}/${venta.id}`);

    expect(antes.cuerpo.estado, JSON.stringify(antes.cuerpo)).toBe('certificando');
    expect(despues.cuerpo, JSON.stringify(despues.cuerpo)).toMatchObject({
      estado: 'certificada',
      esDePractica: true,
      tienePdf: true,
      tieneXml: true,
    });
    expect(pdf.estado).toBe(200);
    expect(pdf.cabeceras['content-disposition']).toContain('PRACTICA-SIN-VALIDEZ-FISCAL');
    expect((pdf.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    expect((await e.dueno.get(`${VENTAS}/${venta.id}/factura-electronica/xml`)).estado).toBe(200);
    expect(ficha.cuerpo.facturaElectronica.documento).toEqual(despues.cuerpo.documento);
  });

  it('solo para imprimir el PDF se muestra dentro de un marco de la app; si no, se descarga', async () => {
    const venta = await vender();
    await trabajar();
    const pdf = `${facturaDe(venta.id)}/pdf`;
    const normal = await e.dueno.get(pdf);
    const impresion = await e.dueno.get(`${pdf}?para=imprimir`);
    const xml = await e.dueno.get(`${facturaDe(venta.id)}/xml?para=imprimir`);

    expect(normal.cabeceras['content-disposition']).toContain('attachment');
    expect(impresion.cabeceras['content-disposition']).toContain('inline');
    expect(impresion.cabeceras['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(xml.cabeceras['content-disposition']).toContain('attachment');
  });

  it('el cajero sin «ver ventas» no lee la factura de la venta de otro', async () => {
    const venta = await vender();
    const cajera = await crearPersona(entorno, e, { nombres: 'Petrona', permisos: ['ventas.crear'] });
    await darCaja(entorno, e, { usuarioId: cajera.id, cajaIds: [e.cajaId] });

    expect((await cajera.cliente.get(facturaDe(venta.id))).estado).toBe(404);
    expect((await cajera.cliente.get(`${facturaDe(venta.id)}/pdf`)).estado).toBe(404);
    expect((await cajera.cliente.get(`${VENTAS}/${venta.id}`)).estado).toBe(403);
  });

  it('la bandeja nombra la venta a quien la ve', async () => {
    const venta = await vender();
    const { cuerpo } = await e.dueno.get(BANDEJA);
    const nombradas = cuerpo.solicitudes.map((una: { documento: unknown }) => una.documento);

    expect(nombradas, JSON.stringify(cuerpo)).toContainEqual(expect.objectContaining({ visible: true, id: venta.id }));
  });
});

describe('las formas con certificador se editan y se eliminan', () => {
  const datos = (cambios: Record<string, unknown> = {}) => ({
    nombre: 'Efectivo con factura',
    conexionId: e.conexionId,
    tipoDte: 'FACT',
    localidadId: e.localidadId,
    ...cambios,
  });

  it('guarda sus cajas, no cambia de documento y solo se elimina sin ventas', async () => {
    const creada = await e.cuenta.propietario.post(FORMAS_CON_CERTIFICADOR, datos());
    const ruta = `${FORMAS_CON_CERTIFICADOR}/${creada.cuerpo.id}`;
    const editada = await e.cuenta.propietario.put(
      ruta,
      datos({ aplicaATodasLasCajas: false, cajas: [e.cajaId], admiteCredito: true }),
    );
    const deOtroTipo = await e.cuenta.propietario.put(ruta, datos({ tipoDte: 'FCAM' }));
    const usada = await e.cuenta.propietario.delete(`${FORMAS_CON_CERTIFICADOR}/${e.formaFacturaId}`);

    expect(editada.cuerpo, JSON.stringify(editada.cuerpo)).toMatchObject({ cajas: [e.cajaId] });
    expect(deOtroTipo.cuerpo.error.codigo).toBe('forma_invalida');
    expect(usada.estado, JSON.stringify(usada.cuerpo)).toBeGreaterThanOrEqual(400);
    expect(usada.estado).toBeLessThan(500);
    expect((await e.cuenta.propietario.delete(ruta)).estado).toBe(204);
  });

  it('el producto exento elige su base legal de la lista', async () => {
    const { cuerpo } = await e.cuenta.propietario.get(EXENCIONES);

    expect(cuerpo.length, JSON.stringify(cuerpo)).toBeGreaterThan(10);
    expect(cuerpo.map((uno: { numero: number }) => uno.numero)).not.toContain(1);
  });
});
