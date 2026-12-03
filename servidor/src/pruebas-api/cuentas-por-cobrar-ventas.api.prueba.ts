import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { P, VENTAS, ventaDe, prepararVentas, type EscenarioDeVentas } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Ventas');
});

describe('registrar una venta de contado de control, con turno', () => {
  it('guarda la venta con el precio del servidor, su número impreso, el turno y el vuelto', async () => {
    const respuesta = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId: e.productos.corte, cantidad: '2' }],
        pagos: [{ medioId: e.medios.efectivo, monto: '100.00', recibido: '120.00' }],
      }),
    );

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      clase: 'control',
      condicion: 'contado',
      entrega: 'entregada',
      estado: 'vigente',
      numero: 1,
      numeroImpreso: 'CV-000001',
      turnoId: e.turnoId,
      subtotal: '100.00',
      total: '100.00',
      nombreDelCliente: 'Cliente de mostrador',
      vendidaPor: e.vendedorId,
      // El comprobante imprime el nombre de usuario (solo letras), nunca el id interno.
      vendidaPorUsuario: expect.stringMatching(/^[a-z]+$/),
    });
    expect(respuesta.cuerpo.lineas[0]).toMatchObject({ cantidad: '2.0000', precioUnitario: '50.00', total: '100.00' });
    expect(respuesta.cuerpo.pagos[0]).toMatchObject({ monto: '100.00', recibido: '120.00', vuelto: '20.00' });
    expect(respuesta.cuerpo).not.toHaveProperty('costoAlRegistrar');
  });

  it('el siguiente número no deja huecos y la venta se puede leer', async () => {
    const segunda = await e.vendedor.post(VENTAS, ventaDe(e));

    expect(segunda.cuerpo.numeroImpreso).toBe('CV-000002');
    const leida = await e.vendedor.get(`${VENTAS}/${segunda.cuerpo.id}`);
    expect(leida.cuerpo.id).toBe(segunda.cuerpo.id);
  });

  it('vende un bien sin existencia y un combo, repartiendo el combo entre sus componentes', async () => {
    const respuesta = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        lineas: [
          { productoId: e.productos.bien, cantidad: '1' },
          { productoId: e.productos.combo, cantidad: '1' },
        ],
        pagos: [{ medioId: e.medios.efectivo, monto: '30.00' }],
      }),
    );

    expect(respuesta.estado).toBe(201);
    const lineas = respuesta.cuerpo.lineas as { orden: number; lineaDeComboId: string | null; total: string }[];
    expect(lineas).toHaveLength(4);
    const padre = lineas[1]!;
    const sumaDeHijos = lineas.slice(2).reduce((suma, linea) => suma + Number(linea.total.replace('.', '')), 0);
    expect(lineas.slice(2).every((linea) => linea.lineaDeComboId === (respuesta.cuerpo.lineas[1].id as string))).toBe(
      true,
    );
    expect(sumaDeHijos).toBe(Number(padre.total.replace('.', '')));
    expect(respuesta.cuerpo.total).toBe('30.00');
  });

  it('un precio mandado por el cliente se ignora: lo pone el servidor', async () => {
    const cuerpo = ventaDe(e, { lineas: [{ productoId: e.productos.corte, cantidad: '1', precio: '1.00' }] });

    const respuesta = await e.vendedor.post(VENTAS, cuerpo);

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo.total).toBe('50.00');
  });

  it('varios medios suman el total y el cheque lleva su banco', async () => {
    const buena = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        pagos: [
          { medioId: e.medios.efectivo, monto: '20.00' },
          { medioId: e.medios.cheque, monto: '30.00', referencia: '0012', bancoDelCheque: 'Banco Industrial' },
        ],
      }),
    );
    const sinBanco = await e.vendedor.post(
      VENTAS,
      ventaDe(e, { pagos: [{ medioId: e.medios.cheque, monto: '50.00', referencia: '0013' }] }),
    );
    const noCuadra = await e.vendedor.post(
      VENTAS,
      ventaDe(e, { pagos: [{ medioId: e.medios.efectivo, monto: '49.99' }] }),
    );

    expect(buena.estado).toBe(201);
    expect(buena.cuerpo.pagos).toHaveLength(2);
    expect(sinBanco.estado).toBe(400);
    expect(noCuadra.estado).toBe(422);
    expect(noCuadra.cuerpo.error.codigo).toBe('pago_no_cuadra');
  });

  it('más de 500 líneas se rechazan antes de tomar un número', async () => {
    const lineas = Array.from({ length: 501 }, () => ({ productoId: e.productos.corte, cantidad: '1' }));

    const respuesta = await e.vendedor.post(
      VENTAS,
      ventaDe(e, { lineas, pagos: [{ medioId: e.medios.efectivo, monto: '25050.00' }] }),
    );

    expect(respuesta.estado).toBe(400);
  });
});

describe('idempotencia: el reintento no duplica la venta', () => {
  it('la misma clave con el mismo contenido responde la venta ya creada, sin gastar otro número', async () => {
    const cuerpo = ventaDe(e);

    const primera = await e.vendedor.post(VENTAS, cuerpo);
    const reintento = await e.vendedor.post(VENTAS, cuerpo);

    expect(reintento.estado).toBe(201);
    expect(reintento.cuerpo.id).toBe(primera.cuerpo.id);
    expect(reintento.cuerpo.numero).toBe(primera.cuerpo.numero);
  });

  it('la misma clave con otro contenido es un conflicto', async () => {
    const cuerpo = ventaDe(e);
    await e.vendedor.post(VENTAS, cuerpo);

    const otra = await e.vendedor.post(VENTAS, {
      ...cuerpo,
      lineas: [{ productoId: e.productos.corte, cantidad: '2' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '100.00' }],
    });

    expect(otra.estado).toBe(409);
    expect(otra.cuerpo.error.codigo).toBe('clave_de_idempotencia_reutilizada');
  });

  it('cinco reintentos a la vez dejan una sola venta y todos responden la misma', async () => {
    const cuerpo = ventaDe(e);

    const respuestas = await Promise.all(Array.from({ length: 5 }, () => e.vendedor.post(VENTAS, cuerpo)));

    expect(respuestas.map((r) => r.estado)).toEqual([201, 201, 201, 201, 201]);
    expect(new Set(respuestas.map((r) => r.cuerpo.id)).size).toBe(1);
    const [fila] = await comoPropietario<{ n: string }>(
      `select count(*) n from cuentas_por_cobrar.ventas where clave_de_idempotencia = $1`,
      [cuerpo.claveDeIdempotencia],
    );
    expect(fila!.n).toBe('1');
  });
});

describe('quién, dónde y con qué forma', () => {
  it('sin el permiso de vender con una forma de control, o sin ver la caja, no se vende', async () => {
    const sinPermiso = await e.sinControl.post(VENTAS, ventaDe(e));
    const cajaAjena = await e.vendedor.post(VENTAS, ventaDe(e, { cajaId: randomUUID() }));

    expect(sinPermiso.estado).toBe(403);
    expect(cajaAjena.estado).toBe(404);
  });

  it('la caja con turno exige turno abierto y la caja encendida', async () => {
    const otraCaja = (
      await e.cuenta.propietario.post(`/api/${P}/cajas`, {
        nombre: 'Sin turno',
        localidadId: null,
        bodegaId: null,
        activa: true,
      })
    ).cuerpo.id;

    const sinTurno = await e.cuenta.propietario.post(VENTAS, ventaDe(e, { cajaId: otraCaja }));
    await comoPropietario(`update cuentas_por_cobrar.funciones_de_empresa set caja = false where empresa_id = $1`, [
      e.cuenta.empresaId,
    ]);
    const apagada = await e.vendedor.post(VENTAS, ventaDe(e));
    await comoPropietario(`update cuentas_por_cobrar.funciones_de_empresa set caja = true where empresa_id = $1`, [
      e.cuenta.empresaId,
    ]);

    expect(sinTurno.estado).toBe(422);
    expect(sinTurno.cuerpo.error.codigo).toBe('turno_no_abierto');
    expect(apagada.estado).toBe(422);
    expect(apagada.cuerpo.error.codigo).toBe('funcion_apagada');
  });

  it('una forma limitada a otra caja no se ofrece aquí', async () => {
    const otraCaja = (
      await e.cuenta.propietario.post(`/api/${P}/cajas`, {
        nombre: 'Otra',
        localidadId: null,
        bodegaId: null,
        activa: true,
      })
    ).cuerpo.id;
    const limitada = await e.cuenta.propietario.post(`/api/${P}/formas`, {
      nombre: 'Solo otra caja',
      activa: true,
      tituloDelComprobante: 'Ticket',
      plantilla: 'ticket_58',
      admiteCredito: false,
      aplicaATodasLasCajas: false,
      aplicaATodosLosUsuarios: true,
      cajas: [{ cajaId: otraCaja, predeterminada: false }],
      usuarios: [],
      prefijo: 'OC',
    });

    const respuesta = await e.vendedor.post(VENTAS, ventaDe(e, { formaId: limitada.cuerpo.id }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('forma_no_permitida');
  });

  it('un producto inactivo no se vende', async () => {
    const id = (
      await e.cuenta.propietario.post(`/api/${P}/productos`, {
        nombre: 'Descontinuado',
        codigo: null,
        tipo: 'servicio',
        articuloId: null,
        descarga: null,
        precio: '10.00',
        categoriaDeVenta: null,
        conceptoDeIngresoId: null,
        claseFiscal: 'gravada',
        activo: false,
        componentes: [],
      })
    ).cuerpo.id;

    const respuesta = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId: id, cantidad: '1' }],
        pagos: [{ medioId: e.medios.efectivo, monto: '10.00' }],
      }),
    );

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('producto_no_vendible');
  });
});
