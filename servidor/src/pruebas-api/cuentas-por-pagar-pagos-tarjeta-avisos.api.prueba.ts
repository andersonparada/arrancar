/**
 * TC-5: los avisos de retención del pago con tarjeta, separados por impuesto (§4.6, P-2 b), y «quien autorizó no paga»
 * (§3.8) con una tarjeta.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { EscenarioDePagos } from './soporte/cuentas-por-pagar-pagar.js';
import { crearTarjeta, cuerpoDeTarjeta } from './soporte/cuentas-por-pagar-tarjeta.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;
let tarjetaId = '';

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxptarjetaavisos');
  tarjetaId = await crearTarjeta(e);
});

const tarjeta = (proveedorId: string, aplicaciones: Array<{ cargoId: string; monto: string }>) =>
  e.pagar(cuerpoDeTarjeta({ proveedorId, cuentaBancariaId: tarjetaId, aplicaciones }));

const ficha = async (id: string) => (await e.propietario().get(`/api/cuentas-por-pagar/documentos/${id}`)).cuerpo;

describe('los avisos de retención con tarjeta', () => {
  it('con la empresa agente de IVA avisa que el emisor retiene y no lo descuenta', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo('5600.00');
    expect(Number((await ficha(cargo)).retenciones)).toBeGreaterThan(0);

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: (await ficha(cargo)).saldo }]);

    const avisos: string[] = respuesta.cuerpo.avisos;
    expect(
      avisos.filter((aviso) => aviso.includes('la retención del IVA de esta factura la practica la operadora')),
    ).toHaveLength(1);
    expect(avisos.join(' ')).not.toContain('no descuenta retenciones');
  });

  it('con varios cargos con retención de IVA el aviso sale una sola vez', async () => {
    const proveedor = await e.mundo.unProveedor();
    const uno = await e.cargoAutorizado(proveedor, '5600.00');
    const dos = await e.cargoAutorizado(proveedor, '5600.00');
    await e.contrasena(proveedor, [uno, dos]);

    const respuesta = await tarjeta(proveedor.proveedorId, [
      { cargoId: uno, monto: (await ficha(uno)).saldo },
      { cargoId: dos, monto: (await ficha(dos)).saldo },
    ]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const avisos: string[] = respuesta.cuerpo.avisos;
    expect(avisos.filter((aviso) => aviso.includes('retención del IVA de esta factura la practica'))).toHaveLength(1);
  });

  it('una empresa que no es agente de IVA no recibe el aviso de IVA', async () => {
    const noAgente = await EscenarioDePagos.preparar(entorno, 'cxptarjetanoagente', {
      agenteDeRetencionIva: 'ninguno',
      esAgenteDeRetencionIsr: false,
    });
    const id = await crearTarjeta(noAgente);
    const { proveedor, cargo } = await noAgente.proveedorConCargo('5600.00');

    const respuesta = await noAgente.pagar({
      forma: 'tarjeta',
      proveedorId: proveedor.proveedorId,
      cuentaBancariaId: id,
      aplicaciones: [{ cargoId: cargo, monto: '5600.00' }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.avisos.join(' ')).not.toContain('retención de IVA');
  });

  /** Le pone al documento del libro de un cargo una retención de ISR del régimen opcional simplificado. */
  async function conRetencionDeIsr(cargoId: string): Promise<void> {
    await consultar(
      `insert into libro_de_compras.retenciones (empresa_id, documento_id, impuesto, regla, base, porcentaje,
         monto_propuesto, monto, fecha, constancia_numero, constancia_fecha)
       select d.empresa_id, d.documento_id, 'isr', 'isr_opcional_simplificado', 1000, null, 50, 50, current_date, null, null
         from cuentas_por_pagar.documentos d where d.id = $1`,
      [cargoId],
    );
  }

  it('un proveedor del régimen opcional simplificado da el aviso de ISR (y el de IVA, si lo hay: los dos)', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo('5600.00');
    await conRetencionDeIsr(cargo);

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '1000.00' }]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const avisos: string[] = respuesta.cuerpo.avisos;
    const iva = avisos.findIndex((aviso) => aviso.includes('retención del IVA de esta factura la practica'));
    const isr = avisos.findIndex((aviso) => aviso.includes('La tarjeta no descuenta retenciones'));
    expect(iva).toBeGreaterThanOrEqual(0);
    expect(isr).toBeGreaterThan(iva);
  });

  it('solo con retención de ISR, solo el aviso de ISR', async () => {
    const noAgente = await EscenarioDePagos.preparar(entorno, 'cxptarjetasimpl', {
      agenteDeRetencionIva: 'ninguno',
      esAgenteDeRetencionIsr: false,
    });
    const id = await crearTarjeta(noAgente);
    const { proveedor, cargo } = await noAgente.proveedorConCargo('5600.00');
    await conRetencionDeIsr(cargo);

    const respuesta = await noAgente.pagar({
      forma: 'tarjeta',
      proveedorId: proveedor.proveedorId,
      cuentaBancariaId: id,
      aplicaciones: [{ cargoId: cargo, monto: '1000.00' }],
    });

    const avisos: string = respuesta.cuerpo.avisos.join(' ');
    expect(avisos).toContain('La tarjeta no descuenta retenciones');
    expect(avisos).not.toContain('retención del IVA de esta factura la practica');
  });
});

describe('quien autorizó no paga, con tarjeta', () => {
  const encender = (valores: Record<string, unknown>) =>
    fijarAprobaciones(entorno, e.mundo.escenario.cuenta.empresaId, {
      ...SIN_APROBACIONES,
      niveles: NIVELES_DE_PRUEBA,
      ...valores,
    });

  it('con las notas de débito pidiendo aprobación, quien autorizó la factura no paga con tarjeta', async () => {
    await encender({ notas_de_debito: true });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizador_no_paga');
  });

  it('con la aprobación apagada, quien autorizó sí paga con tarjeta (y el cargo no pide aprobación)', async () => {
    await encender({ niveles: null });
    const { proveedor, cargo } = await e.proveedorConCargo('300.00');

    const respuesta = await tarjeta(proveedor.proveedorId, [{ cargoId: cargo, monto: '300.00' }]);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  });
});
