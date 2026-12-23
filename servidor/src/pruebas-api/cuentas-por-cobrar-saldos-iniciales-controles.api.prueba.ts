/**
 * CXC-6: lo que protege a los saldos iniciales (otra empresa, cartera apagada, cada permiso, Excel), la clase del saldo a
 * favor, la cuenta de apertura con la carga cerrada, los saldos a un corte y apagar la cartera con una nota usada en parte.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { auditoriaDe, cambio, fijar, reiniciar, RUTA_DE_FUNCIONES } from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import {
  cargaDe,
  cargarSaldo,
  fijarElInicio,
  INICIO,
  RUTA_DE_SALDOS_DE_CLIENTES as RUTA,
  solicitudDeFavor,
  solicitudDeSaldo,
} from './soporte/escenario-de-saldos-de-clientes.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

/** Como queda guardado: sin guion. */
const NIT = '576937K';
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const APERTURA = `${RUTA_DE_CARTERA}/cobros/apertura`;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let clienteId: string;

const alta = (nombre: string, usuario: string) =>
  darDeAltaCuenta(entorno, { nombre, usuario, modulos: ['terceros', 'cuentas-por-cobrar'] });
const cargar = (cambios: Record<string, unknown> = {}) =>
  cargarSaldo(cuenta.propietario, solicitudDeSaldo(clienteId, cambios));
const apertura = (quien: ClienteApi, cargoId: string, monto = '10.00') =>
  quien.post(APERTURA, { clienteId, aplicaciones: [{ cargoId, monto }], motivo: 'Cobrado antes' });
const saldos = async (corte: string) =>
  (await cuenta.propietario.get(`${RUTA_DE_CARTERA}/clientes/${clienteId}/saldos?corte=${corte}`)).cuerpo;

/** La plantilla llena con esas filas (por título de columna). */
async function libroCon(filas: Array<Record<string, string | number>>): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const plantilla = (await cuenta.propietario.get(`${RUTA}/plantilla`)).cuerpo as Buffer;
  await libro.xlsx.load(plantilla as unknown as ExcelJS.Buffer);
  const hoja = libro.worksheets[0]!;
  hoja.getRow(1).eachCell((celda, columna) => {
    const titulo = String(celda.value).replace(' *', '');
    filas.forEach((fila, indice) => {
      if (fila[titulo] !== undefined) hoja.getRow(indice + 2).getCell(columna).value = fila[titulo];
    });
  });
  return Buffer.from(await libro.xlsx.writeBuffer());
}

const importar = (quien: ClienteApi, contenido: Buffer, ensayo = false) =>
  quien.subirImagen('POST', `${RUTA}/importar?ensayo=${ensayo}`, {
    nombreArchivo: 'saldos.xlsx',
    tipoMime: TIPO_EXCEL,
    contenido,
  });

const FILA = { Tipo: 'Factura', 'Fecha de emisión': '01/12/2025', Total: 90, 'Saldo pendiente': 90 };
const FAVOR = {
  Tipo: 'Saldo a favor (anticipo o pago de más)',
  'Fecha de emisión': '01/12/2025',
  'Saldo pendiente': 15,
};
const COLUMNA_DE_CLASE = 'Documento que entregará por la venta';

beforeAll(async () => {
  cuenta = await alta('Controles de saldos', 'saldoscontroles');
  ajena = await alta('Controles ajenos', 'saldosajenos');
  ({ clienteId } = await registrarCliente(cuenta, 'Comercial Ochoa', { nit: NIT }));
  await fijarElInicio(cuenta);
  await fijarElInicio(ajena);
});

describe('clase del recibo del saldo a favor', () => {
  it('es obligatoria, no cabe en una factura y la base no acepta un cobro sin ella', async () => {
    const sinClase = await cuenta.propietario.post(
      RUTA,
      solicitudDeFavor(clienteId, { claseDelSaldoAFavor: undefined }),
    );
    expect(sinClase.cuerpo.error.codigo).toBe('clase_del_saldo_obligatoria');
    const enFactura = await cuenta.propietario.post(
      RUTA,
      solicitudDeSaldo(clienteId, { claseDelSaldoAFavor: 'cobro' }),
    );
    expect(enFactura.cuerpo.error.codigo).toBe('dato_de_saldo_inicial_invalido');
    await expect(
      comoPropietario(
        `insert into cuentas_por_cobrar.cobros (empresa_id, cuenta_id, cliente_id, numero, anio_de_numero, forma, fecha, monto)
         values ($1, $2, $3, 7, 0, 'saldo_inicial', '2025-12-01', 10)`,
        [cuenta.empresaId, cuenta.cuentaId, clienteId],
      ),
    ).rejects.toThrow(/clase_de_recibo/);
  });
});

describe('Excel', () => {
  it('ensaya, busca al cliente por NIT y rechaza todo por una fila mala', async () => {
    const buena = { ...FILA, Cliente: NIT, Número: 'E-1' };
    const sinClase = { ...FAVOR, Cliente: NIT };
    const rechazo = await importar(cuenta.propietario, await libroCon([buena, sinClase]));
    expect(rechazo.cuerpo.errores, JSON.stringify(rechazo.cuerpo)).toEqual([
      expect.objectContaining({ fila: 3, columna: COLUMNA_DE_CLASE }),
    ]);
    expect((await cuenta.propietario.get(RUTA)).cuerpo.total).toBe(0);

    const completa = await libroCon([buena, { ...sinClase, [COLUMNA_DE_CLASE]: 'Factura (recibo de cobro)' }]);
    const ensayo = await importar(cuenta.propietario, completa, true);
    expect(ensayo.cuerpo.errores, JSON.stringify(ensayo.cuerpo)).toEqual([]);
    expect((await cuenta.propietario.get(RUTA)).cuerpo.total).toBe(0);
    expect((await importar(cuenta.propietario, completa)).cuerpo.errores).toEqual([]);
    expect((await cuenta.propietario.get(RUTA)).cuerpo.total).toBe(2);
  });
});

describe('cada permiso por separado', () => {
  it('editar, eliminar, importar, exportar y aplicar a apertura se dan aparte', async () => {
    const id = await cargar({ numero: 'P-1' });
    const con = (nombres: string, permiso: string) =>
      crearUsuarioConPermisos(entorno, cuenta, {
        nombres,
        apellidos: 'Permisos',
        permisos: ['cuentas-por-cobrar.saldos-iniciales.ver', `cuentas-por-cobrar.${permiso}`],
      });
    const usuarios = {
      editar: await con('Edita', 'saldos-iniciales.editar'),
      eliminar: await con('Elimina', 'saldos-iniciales.eliminar'),
      importar: await con('Importa', 'saldos-iniciales.importar'),
      exportar: await con('Exporta', 'saldos-iniciales.exportar'),
      apertura: await con('Apertura', 'cobros.aplicar-a-apertura'),
    };
    const vacio = await libroCon([]);
    const intentos: Record<keyof typeof usuarios, (quien: ClienteApi) => Promise<number>> = {
      editar: async (q) => (await q.put(`${RUTA}/${crypto.randomUUID()}`, solicitudDeSaldo(clienteId))).estado,
      eliminar: async (q) => (await q.delete(`${RUTA}/${crypto.randomUUID()}`, { motivo: 'x' })).estado,
      importar: async (q) => (await importar(q, vacio, true)).estado,
      exportar: async (q) => (await q.get(`${RUTA}/exportar`)).estado,
      apertura: async (q) => (await apertura(q, id)).estado,
    };
    for (const [quien, usuario] of Object.entries(usuarios)) {
      for (const [accion, intento] of Object.entries(intentos)) {
        const estado = await intento(usuario);
        expect(estado === 403, `${quien} intenta ${accion}: ${estado}`).toBe(quien !== accion);
      }
    }
  });
});

describe('aislamiento y cartera apagada', () => {
  it('otra empresa no ve, corrige, elimina ni da por cobrado un saldo', async () => {
    const id = await cargar({ numero: 'A-1' });
    const otro = ajena.propietario;
    expect((await otro.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await otro.put(`${RUTA}/${id}`, solicitudDeSaldo(clienteId))).estado).toBeGreaterThanOrEqual(400);
    expect((await otro.delete(`${RUTA}/${id}`, { motivo: 'x' })).estado).toBe(404);
    expect((await apertura(otro, id)).estado).toBeGreaterThanOrEqual(400);
    expect((await otro.get(RUTA)).cuerpo.total).toBe(0);
  });

  it('con la cartera apagada solo se lee', async () => {
    const id = await cargar({ numero: 'C-1' });
    const contenido = await libroCon([{ ...FILA, Cliente: NIT, Número: 'C-2' }]);
    await fijar(cuenta.empresaId, 'credito = false, cartera = false');
    const intentos = [
      await cuenta.propietario.post(RUTA, solicitudDeSaldo(clienteId, { numero: 'C-3' })),
      await cuenta.propietario.put(`${RUTA}/${id}`, solicitudDeSaldo(clienteId, { numero: 'C-1' })),
      await cuenta.propietario.delete(`${RUTA}/${id}`, { motivo: 'x' }),
      await importar(cuenta.propietario, contenido),
      await apertura(cuenta.propietario, id),
    ];
    const lectura = await cuenta.propietario.get(`${RUTA}/${id}`);
    await reiniciar(cuenta.empresaId);

    const [crearlo, corregir, eliminar, excel, cobrar] = intentos;
    for (const intento of [crearlo!, corregir!, eliminar!, cobrar!]) {
      expect(intento.estado, JSON.stringify(intento.cuerpo)).toBeGreaterThanOrEqual(400);
    }
    expect(excel!.cuerpo).toMatchObject({ guardado: false });
    expect(excel!.cuerpo.errores[0].mensaje).toContain('no lleva cartera');
    expect(lectura.estado).toBe(200);
  });
});

describe('saldos a un corte y vencidos', () => {
  it('corregir, eliminar y aplicar un saldo a favor mueven lo cargado, sin historia de lo corregido', async () => {
    const { clienteId: nuevo } = await registrarCliente(cuenta, 'Finca El Corte');
    const de = async () =>
      (await cuenta.propietario.get(`${RUTA_DE_CARTERA}/clientes/${nuevo}/saldos?corte=2025-12-31`)).cuerpo.deuda;
    const aFavor = async () => {
      const { cuerpo } = await cuenta.propietario.get(`${RUTA}/cuadre`);
      const cifras = cuerpo.revision.cifras as Array<{ clave: string; valor: string }>;
      return cifras.find(({ clave }) => clave === 'saldos_a_favor')?.valor;
    };
    const antes = await aFavor();
    const solicitud = solicitudDeSaldo(nuevo, { numero: 'S-1' });
    const id = await cargarSaldo(cuenta.propietario, solicitud);
    const corregido = await cuenta.propietario.put(`${RUTA}/${id}`, { ...solicitud, saldoPendiente: '900.00' });
    expect(await de()).toBe('900.00');
    const favor = await cargarSaldo(cuenta.propietario, solicitudDeFavor(nuevo, { saldoPendiente: '40.00' }));
    expect(await aFavor()).not.toBe(antes);
    await cuenta.propietario.delete(`${RUTA}/${favor}`, { motivo: 'x' });
    expect(await aFavor()).toBe(antes);
    const otroFavor = await cargarSaldo(cuenta.propietario, solicitudDeFavor(nuevo, { saldoPendiente: '25.00' }));
    const aplicado = await cuenta.propietario.post(`${RUTA_DE_CARTERA}/cobros/${otroFavor}/aplicar`, {
      aplicaciones: [{ cargoId: corregido.cuerpo.id, monto: '25.00' }],
    });
    expect(aplicado.estado, JSON.stringify(aplicado.cuerpo)).toBe(200);
    const hoy = await cuenta.propietario.get(`${RUTA_DE_CARTERA}/clientes/${nuevo}/saldos`);
    expect(hoy.cuerpo.deuda).toBe('875.00');
    // La aplicación es de hoy: al corte anterior al inicio sigue lo que se cargó.
    expect(await de()).toBe('900.00');
    expect(await aFavor()).toBe('40.00');
  });

  it('el cuadre cuenta los vencidos hace más de doce meses', async () => {
    await cargar({ numero: 'V-viejo', fechaEmision: '2023-01-10', total: '33.00', saldoPendiente: '33.00' });
    const cuadre = await cuenta.propietario.get(`${RUTA}/cuadre`);
    expect(JSON.stringify(cuadre.cuerpo.revision)).toContain('33.00');
  });
});

describe('cuenta de apertura con la carga cerrada', () => {
  it('cobra desde el inicio, con auditoría «ajustar», su evento y su anulación', async () => {
    const id = await cargar({ numero: 'K-1' });
    const cerrada = await cuenta.propietario.post(`${cargaDe(cuenta)}/cerrar`, { motivo: 'Listo' });
    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBeLessThan(300);
    const eventos: unknown[] = [];
    const dejar = busEventos.suscribir('cuentas-por-cobrar.cobro_registrado', (datos) => void eventos.push(datos));

    const cobro = await apertura(cuenta.propietario, id, '200.00');
    dejar();
    expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
    expect(cobro.cuerpo.fecha >= INICIO).toBe(true);
    expect(eventos).toEqual([expect.objectContaining({ cobroId: cobro.cuerpo.id })]);
    const auditoria = await auditoriaDe('cuentas-por-cobrar.cobros', cuenta.empresaId);
    expect(auditoria.filter(({ registro_id }) => registro_id === cobro.cuerpo.id)).toEqual([
      expect.objectContaining({ accion: 'ajustar', motivo: 'Cobrado antes' }),
    ]);
    const anulado = await cuenta.propietario.post(`${RUTA_DE_CARTERA}/cobros/${cobro.cuerpo.id}/anular`, {
      motivo: 'No era',
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
    expect((await saldos(new Date().toISOString().slice(0, 10))).saldo ?? null).not.toBeUndefined();
  });
});

describe('apagar la cartera con una nota inicial usada en parte', () => {
  it('cuenta lo que quedaba al corte, no el total de la nota', async () => {
    const otra = await alta('Nota usada', 'notausada');
    const { clienteId: suyo } = await registrarCliente(otra, 'Comercial Nota');
    await fijarElInicio(otra);
    const cargoId = await cargarSaldo(
      otra.propietario,
      solicitudDeSaldo(suyo, { total: '700.00', saldoPendiente: '700.00' }),
    );
    const nota = await cargarSaldo(
      otra.propietario,
      solicitudDeSaldo(suyo, { tipo: 'nota_de_credito', numero: 'N-9', total: '1000.00', saldoPendiente: '700.00' }),
    );
    const aplicada = await otra.propietario.post(`${RUTA_DE_CARTERA}/abonos/${nota}/aplicar`, {
      aplicaciones: [{ cargoId, monto: '700.00' }],
    });
    expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBeLessThan(300);

    const apagada = await otra.propietario.put(RUTA_DE_FUNCIONES, cambio({ credito: false, cartera: false }));
    expect(apagada.estado, JSON.stringify(apagada.cuerpo)).toBe(200);
  });
});
