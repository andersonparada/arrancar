import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/numeraciones';
const FORMAS = '/api/cuentas-por-cobrar/formas';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let formaId: string;
let cajaDirectaId: string;
let contador = 0;

const nueva = (cambios: Record<string, unknown> = {}) => {
  contador += 1;
  return {
    nombre: `Numeración ${contador}`,
    documento: 'venta',
    formaId,
    cajaId: null,
    prefijo: `N${contador}`,
    ...cambios,
  };
};

type Numeracion = { id: string; prefijo: string; documento: string; activa: boolean; vistaPrevia: string | null };
const listar = async (quien: CuentaDePrueba = cuenta) => (await quien.propietario.get(RUTA)).cuerpo as Numeracion[];

beforeAll(async () => {
  const modulos = ['terceros', 'cuentas-por-cobrar'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Numeraciones', usuario: 'propietarionumeraciones', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Numeraciones ajena',
    usuario: 'propietarionumeracionesajena',
    modulos,
  });
  const forma = await cuenta.propietario.post(FORMAS, {
    nombre: 'Mostrador',
    tituloDelComprobante: 'Comprobante de venta',
    plantilla: 'ticket_80',
    prefijo: 'CV',
  });
  formaId = forma.cuerpo.id;
  const [directa] = await comoPropietario<{ id: string }>(
    `select id from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'`,
    [cuenta.empresaId],
  );
  cajaDirectaId = directa!.id;
});

describe('numeraciones de control por API', () => {
  it('la empresa nueva ya tiene los recibos de cobro y de pago, y cada forma su general', async () => {
    const lista = await listar();

    expect(lista.map((n) => [n.documento, n.prefijo]).sort()).toEqual([
      ['recibo_de_cobro', 'RC'],
      ['recibo_de_pago', 'RP'],
      ['venta', 'CV'],
    ]);
    expect(lista.find((n) => n.prefijo === 'CV')?.vistaPrevia).toBe('CV-000001');
  });

  it('se crea una por caja, se cambia, se inactiva y se elimina', async () => {
    const creada = await cuenta.propietario.post(RUTA, nueva({ cajaId: cajaDirectaId, prefijo: 'DI' }));
    const id = creada.cuerpo.id;
    const cambio = { nombre: 'De la directa', prefijo: 'DR', cajaId: cajaDirectaId, activa: true };

    const cambiada = await cuenta.propietario.put(`${RUTA}/${id}`, cambio);
    const inactiva = await cuenta.propietario.put(`${RUTA}/${id}`, { ...cambio, activa: false });
    const eliminada = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(creada.estado).toBe(201);
    expect(cambiada.cuerpo).toMatchObject({ prefijo: 'DR', cajaNombre: expect.any(String) });
    expect(inactiva.cuerpo.activa).toBe(false);
    expect(eliminada.estado).toBe(204);
  });

  it('el prefijo se valida y no se repite, y una sola activa por destino', async () => {
    const parecido = await cuenta.propietario.post(RUTA, nueva({ prefijo: 'FACT' }));
    const unaLetra = await cuenta.propietario.post(RUTA, nueva({ prefijo: 'A' }));
    const repetido = await cuenta.propietario.post(
      RUTA,
      nueva({ documento: 'recibo_de_pago', formaId: null, prefijo: 'RP' }),
    );
    const dosActivas = await cuenta.propietario.post(RUTA, nueva());

    expect(parecido.cuerpo.error.codigo).toBe('titulo_no_permitido');
    expect(unaLetra.cuerpo.error.codigo).toBe('prefijo_invalido');
    expect(repetido.estado).toBe(409);
    expect(repetido.cuerpo.error.codigo).toBe('prefijo_repetido');
    expect(dosActivas.cuerpo.error.codigo).toBe('numeracion_activa_repetida');
  });

  it('fijar el número inicial exige su permiso, solo sube y queda en la auditoría', async () => {
    const creada = await cuenta.propietario.post(
      RUTA,
      nueva({ documento: 'recibo_de_cobro', formaId: null, prefijo: 'RX', cajaId: cajaDirectaId }),
    );
    const id = creada.cuerpo.id;
    const editor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Edita',
      permisos: ['cuentas-por-cobrar.numeraciones.ver', 'cuentas-por-cobrar.numeraciones.editar'],
    });

    const sinPermiso = await editor.put(`${RUTA}/${id}/numero-inicial`, { numero: 350 });
    const fijada = await cuenta.propietario.put(`${RUTA}/${id}/numero-inicial`, { numero: 350 });
    const bajar = await cuenta.propietario.put(`${RUTA}/${id}/numero-inicial`, { numero: 10 });
    const fuera = await cuenta.propietario.put(`${RUTA}/${id}/numero-inicial`, { numero: 10_000_000 });
    const entradas = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'cuentas-por-cobrar.numeraciones' and registro_id = $1 order by creado_en, id`,
      [id],
    );

    expect(sinPermiso.estado).toBe(403);
    expect(fijada.cuerpo).toMatchObject({ proximoNumero: 350, vistaPrevia: 'RX-000350' });
    expect(bajar.cuerpo.error.codigo).toBe('numero_inicial_no_permitido');
    expect(fuera.estado).toBe(400);
    expect(entradas.map((entrada) => entrada.accion)).toEqual(['configurar', 'ajustar']);
  });

  it('reemplazar pide crear y editar, inactiva la vieja y crea la nueva', async () => {
    const vieja = await cuenta.propietario.post(
      RUTA,
      nueva({ documento: 'recibo_de_pago', formaId: null, prefijo: 'RY', cajaId: cajaDirectaId }),
    );
    const soloCrea = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Crea numeraciones',
      apellidos: 'Crea',
      permisos: ['cuentas-por-cobrar.numeraciones.ver', 'cuentas-por-cobrar.numeraciones.crear'],
    });

    const denegado = await soloCrea.post(`${RUTA}/${vieja.cuerpo.id}/reemplazar`, { nombre: 'Nueva', prefijo: 'RZ' });
    const reemplazo = await cuenta.propietario.post(`${RUTA}/${vieja.cuerpo.id}/reemplazar`, {
      nombre: 'Nueva',
      prefijo: 'RZ',
    });
    const lista = await listar();

    expect(denegado.estado).toBe(403);
    expect(reemplazo.estado).toBe(201);
    expect(reemplazo.cuerpo).toMatchObject({ prefijo: 'RZ', activa: true, vistaPrevia: 'RZ-000001' });
    expect(lista.find((n) => n.id === vieja.cuerpo.id)?.activa).toBe(false);
  });

  it('quien no ve todas las cajas no crea ni cambia una numeración general', async () => {
    const vendedor = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Vende',
      apellidos: 'Poco',
      permisos: [
        'cuentas-por-cobrar.numeraciones.ver',
        'cuentas-por-cobrar.numeraciones.crear',
        'cuentas-por-cobrar.numeraciones.editar',
      ],
    });
    const general = (await listar()).find((n) => n.prefijo === 'RC')!;

    const crear = await vendedor.post(RUTA, nueva({ documento: 'recibo_de_cobro', formaId: null, prefijo: 'RW' }));
    const cambiar = await vendedor.put(`${RUTA}/${general.id}`, {
      nombre: 'Recibos',
      prefijo: 'RC',
      cajaId: null,
      activa: true,
    });
    const crearEnCajaAjena = await vendedor.post(RUTA, nueva({ cajaId: cajaDirectaId, prefijo: 'RV' }));

    expect(crear.estado).toBe(403);
    expect(cambiar.estado).toBe(403);
    expect(crearEnCajaAjena.cuerpo.error.codigo).toBe('caja_no_encontrada');
  });

  it('otra cuenta no las ve; solo se exportan, no se importan', async () => {
    const ajenas = await listar(otraCuenta);
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(ajenas.map((n) => n.prefijo).sort()).toEqual(['RC', 'RP']);
    expect(exportado.estado).toBe(200);
    expect((exportado.cuerpo as Buffer).subarray(0, 2).toString()).toBe('PK');
    expect((await cuenta.propietario.post(`${RUTA}/importar`, {})).estado).toBe(404);
  });
});
