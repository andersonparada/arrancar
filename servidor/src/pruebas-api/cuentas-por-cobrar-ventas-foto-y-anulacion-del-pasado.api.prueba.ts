import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { CONTRASENA_DE_PRUEBA, crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  AUTORIZACIONES,
  P,
  VENTAS,
  fijarTopeDeCobroDirecto,
  prepararVentas,
  ventaDe,
  type EscenarioDeVentas,
} from './ventas-y-cobros.soporte.js';
import { hashDeAutorizacionDeVenta } from '../modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/hashes-de-venta.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let dina: ClienteApi;
let usuarioDeVera: string;

const apagarCaja = () =>
  comoPropietario(`update cuentas_por_cobrar.funciones_de_empresa set caja = false where empresa_id = $1`, [
    e.cuenta.empresaId,
  ]);

beforeAll(async () => {
  e = await prepararVentas(entorno, 'VentasFotoYPasado');
  dina = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Dina',
    apellidos: 'Directa',
    permisos: [
      `${P}.ventas.crear`,
      `${P}.ventas.ver`,
      `${P}.ventas.vender-control`,
      `${P}.ventas.vender-sin-turno`,
      `${P}.ventas.anular-turno-cerrado`,
      `${P}.ventas.anular`,
    ],
  });
  usuarioDeVera = (await e.vendedor.get('/api/sesion')).cuerpo.usuario.usuario;
});

const quitarElHistorialFiscal = () =>
  comoPropietario(`delete from libro_de_compras.datos_fiscales_de_empresa where empresa_id = $1`, [e.cuenta.empresaId]);

afterAll(quitarElHistorialFiscal);

describe('la foto fiscal de la venta (§3.6)', () => {
  it('copia el NIT, el nombre y el régimen del mes, y no el de un mes futuro', async () => {
    await comoPropietario(`update core.empresas set nit = '5300002' where id = $1`, [e.cuenta.empresaId]);
    await comoPropietario(
      `insert into libro_de_compras.datos_fiscales_de_empresa (empresa_id, vigente_desde, tipo_de_persona, regimen_iva, regimen_isr)
       values ($1, null, 'individual', 'pequeno_contribuyente', null),
              ($1, date_trunc('month', now() + interval '1 month')::date, 'individual', 'general', 'utilidades')`,
      [e.cuenta.empresaId],
    );

    const venta = await e.vendedor.post(VENTAS, ventaDe(e, { motivoDeControl: 'contingencia' }));
    await comoPropietario(`update core.empresas set nit = null where id = $1`, [e.cuenta.empresaId]);
    await quitarElHistorialFiscal();

    const [fila] = await comoPropietario<{
      regimen_iva: string | null;
      regimen_isr: string | null;
      foto_fiscal: { empresa: { nit: string; nombre: string } };
    }>(`select regimen_iva, regimen_isr, foto_fiscal from cuentas_por_cobrar.ventas where id = $1`, [venta.cuerpo.id]);
    expect(venta.estado).toBe(201);
    expect(fila).toMatchObject({ regimen_iva: 'pequeno_contribuyente', regimen_isr: null });
    expect(fila!.foto_fiscal.empresa).toMatchObject({ nit: '5300002' });
    expect(fila!.foto_fiscal.empresa.nombre).not.toBe('');
  });
});

describe('anular una venta directa de un día anterior (§24.8-M.1)', () => {
  it('quien autoriza también necesita anular-turno-cerrado', async () => {
    await apagarCaja();
    await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 1000);
    const venta = (await dina.post(VENTAS, ventaDe(e, { cajaId: e.cajaDirectaId }))).cuerpo;
    await comoPropietario(
      `update cuentas_por_cobrar.ventas set fecha = fecha - 1, fecha_de_entrega = fecha_de_entrega - 1 where id = $1`,
      [venta.id],
    );
    const autorizar = (usuario: string) =>
      dina.post(AUTORIZACIONES, {
        cajaId: e.cajaDirectaId,
        accion: 'anular_venta',
        delPasado: true,
        usuario,
        contrasena: CONTRASENA_DE_PRUEBA,
        monto: '50.00',
        hashDeOperacion: hashDeAutorizacionDeVenta({
          accion: 'anular_venta',
          cajaId: e.cajaDirectaId,
          referencia: venta.id,
          montoEnCentavos: 5000,
        }),
      });
    const anular = (autorizacionId: string) =>
      dina.post(`${VENTAS}/${venta.id}/anular`, {
        motivo: 'Error',
        autorizacionId,
        devolucion: { recibio: 'Cliente' },
      });

    const sinPermiso = await autorizar(usuarioDeVera);
    const conPermiso = await autorizar(e.usuarioDelEncargado);
    const anulada = await anular(conPermiso.cuerpo.autorizacionId);

    expect(sinPermiso.estado).toBe(422);
    expect(sinPermiso.cuerpo.error.codigo).toBe('autorizador_sin_permiso');
    expect(anulada.estado).toBe(200);
    expect(anulada.cuerpo.estado).toBe('anulada');
  });

  it('aunque se pida la autorización sin avisar que es del pasado, al anular se vuelve a revisar', async () => {
    const venta = (await dina.post(VENTAS, ventaDe(e, { cajaId: e.cajaDirectaId }))).cuerpo;
    await comoPropietario(
      `update cuentas_por_cobrar.ventas set fecha = fecha - 1, fecha_de_entrega = fecha_de_entrega - 1 where id = $1`,
      [venta.id],
    );
    const concedida = await dina.post(AUTORIZACIONES, {
      cajaId: e.cajaDirectaId,
      accion: 'anular_venta',
      usuario: usuarioDeVera,
      contrasena: CONTRASENA_DE_PRUEBA,
      monto: '50.00',
      hashDeOperacion: hashDeAutorizacionDeVenta({
        accion: 'anular_venta',
        cajaId: e.cajaDirectaId,
        referencia: venta.id,
        montoEnCentavos: 5000,
      }),
    });

    const respuesta = await dina.post(`${VENTAS}/${venta.id}/anular`, {
      motivo: 'Error',
      autorizacionId: concedida.cuerpo.autorizacionId,
      devolucion: { recibio: 'Cliente' },
    });

    expect(concedida.estado).toBe(201);
    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizador_sin_permiso');
    expect((await dina.get(`${VENTAS}/${venta.id}`)).cuerpo.estado).toBe('vigente');
  });
});
