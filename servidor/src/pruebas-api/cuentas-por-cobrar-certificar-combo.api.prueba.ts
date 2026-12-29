/**
 * FEL-C4: un combo se factura por sus componentes; al Libro, al cargo y al recibo llega lo mismo que dice el XML, sin
 * sumar otra vez la línea del combo (que no lleva concepto de ingreso).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import { crearProducto } from './ventas-con-descarga.soporte.js';
import {
  FORMAS_CON_CERTIFICADOR,
  prepararConCertificador,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';

const entorno = usarEntornoApi();

/** Un combo de Q112.00 con dos componentes de Q56.00; solo ellos llevan concepto de ingreso. */
async function crearCombo(e: EscenarioConCertificador): Promise<string> {
  const [{ concepto }] = (await comoPropietario<{ concepto: string }>(
    'select concepto_de_ingreso_id as concepto from cuentas_por_cobrar.productos where id = $1',
    [e.maizId],
  )) as [{ concepto: string }];
  const comun = { ...e, referencias: undefined as never };
  const componente = () =>
    crearProducto(comun, {
      tipo: 'bien_sin_existencia',
      fueraDeBodega: true,
      precio: '56.00',
      conceptoDeIngresoId: concepto,
    });
  const componentes = [await componente(), await componente()].map((productoId) => ({ productoId, cantidad: '1' }));
  return crearProducto(comun, { tipo: 'combo', precio: '112.00', componentes });
}

async function certificar(e: EscenarioConCertificador, cambios: Record<string, unknown>) {
  const respuesta = await venderCertificada(e, {
    pagos: [{ medioId: e.medios.efectivo, monto: '112.00' }],
    ...cambios,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const { dueno } = dependenciasDelMotor(dependenciasCompartidas(), () => undefined);
  const motor = new MotorDePrueba();
  await motor.vuelta({ dueno });
  await motor.vuelta({ dueno });
  const [rastro] = await comoPropietario<Record<string, unknown>>(
    `select v.estado_fiscal, d.total::text as total, d.iva::text as iva,
            (select c.total::text from cuentas_por_cobrar.documentos c where c.id = v.cargo_id) as cargo,
            (select sum(r.monto)::text from cuentas_por_cobrar.cobros r where r.venta_id = v.id) as cobrado
       from cuentas_por_cobrar.ventas v
       left join cuentas_por_cobrar.certificaciones_fel f on f.id = v.certificacion_id
       left join libro_de_ventas.documentos d on d.id = f.documento_de_libro_id
      where v.id = $1`,
    [respuesta.cuerpo.id],
  );
  return rastro;
}

const casos = (escenario: () => { e: EscenarioConCertificador; formaId: string; comboId: string }, iva: string) => {
  const esperado = { estado_fiscal: 'certificado', total: '112.00', iva };

  it('a consumidor final anota el combo una sola vez', async () => {
    const { e, formaId, comboId } = escenario();

    const rastro = await certificar(e, { formaId, lineas: [{ productoId: comboId, cantidad: '1' }] });

    expect(rastro).toEqual({ ...esperado, cargo: null, cobrado: null });
  });

  it('con cliente deja el cargo y el recibo por el total del combo', async () => {
    const { e, formaId, comboId } = escenario();

    const rastro = await certificar(e, {
      ...{ formaId, clienteId: e.clienteId },
      lineas: [{ productoId: comboId, cantidad: '1' }],
    });

    expect(rastro).toEqual({ ...esperado, cargo: '112.00', cobrado: '112.00' });
  });
};

/** Una sola empresa: primero vende en el régimen general y después pasa a pequeño contribuyente. */
let e: EscenarioConCertificador;
let comboId: string;

beforeAll(async () => {
  e = await prepararConCertificador(entorno, 'combocertificado');
  comboId = await crearCombo(e);
});

describe('el combo en el régimen general', () => {
  casos(() => ({ e, formaId: e.formaFacturaId, comboId }), '12.00');
});

describe('el combo de un pequeño contribuyente', () => {
  let formaId: string;

  beforeAll(async () => {
    await configurarEmpresa(e.cuenta, { regimenIva: 'pequeno_contribuyente' });
    const forma = await e.cuenta.propietario.post(FORMAS_CON_CERTIFICADOR, {
      ...{ nombre: 'Factura pequeña', tipoDte: 'FPEQ', admiteCredito: true },
      ...{ conexionId: e.conexionId, localidadId: e.localidadId },
    });
    expect(forma.estado, JSON.stringify(forma.cuerpo)).toBe(201);
    formaId = forma.cuerpo.id;
  });

  casos(() => ({ e, formaId, comboId }), '0.00');
});
