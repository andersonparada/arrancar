import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { AyudantesDeSanidad } from './soporte/ayudantes-de-sanidad.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const BAJAS = '/api/ganaderia/bajas';
const VENTAS = '/api/ganaderia/ventas';
const COMPRAS = '/api/ganaderia/compras';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let completo: ClienteApi;
let limitado: ClienteApi;
let fincaCompleta: string;
let fincaLimitada: string;
let fincaAjena: string;
let ayudantes: AyudantesDeSanidad;
let contador = 0;

const PERMISOS_DE_FINCA = ['empresas.localidades.ver', 'empresas.localidades.crear', 'empresas.tipos-de-localidad.ver'];
const PERMISOS_DEL_HATO = ['ganaderia.animales.ver', 'ganaderia.animales.crear', 'ganaderia.bajas.ver'];
const SALIDAS = [
  'ganaderia.bajas.crear',
  'ganaderia.ventas.crear',
  'ganaderia.compras.crear',
  'ganaderia.compras.ver',
  'ganaderia.compras.anular',
];

const animalEn = (localidadId: string) => ayudantes.nuevoAnimal({ localidadId, arete: `RG${++contador}` });

const comprar = (cliente: ClienteApi, localidadId: string) =>
  cliente.post(COMPRAS, {
    fecha: '2026-03-01',
    localidadId,
    proveedor: 'Finca Vecina',
    precioTotal: '9000.00',
    moneda: 'GTQ',
    precioIncluyeIva: false,
    animales: [
      {
        arete: `RC${++contador}`,
        especie: 'bovino',
        sexo: 'hembra',
        proposito: 'cria',
        categoria: 'vaca',
        fechaDeNacimiento: '2025-03-01',
        fierroAjeno: 'Fierro X',
      },
    ],
  });

const vender = async (cliente: ClienteApi, animalId: string, cambios: Record<string, unknown> = {}) =>
  cliente.post(VENTAS, {
    fecha: '2026-10-01',
    animalIds: [animalId],
    cliente: 'Coyote Pérez',
    pesoTotalKg: '400',
    precioTotal: '5000.00',
    moneda: 'GTQ',
    ...cambios,
  });

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Reglas', usuario: 'propietarioreglas', modulos });
  completo = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Completo',
    apellidos: 'Salidas',
    permisos: [...PERMISOS_DE_FINCA, ...PERMISOS_DEL_HATO, ...SALIDAS, 'ganaderia.ventas.ver'],
  });
  limitado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Limitado',
    apellidos: 'Salidas',
    permisos: [...PERMISOS_DE_FINCA, ...PERMISOS_DEL_HATO, ...SALIDAS],
  });
  fincaCompleta = await crearLocalidadDePrueba(completo, 'REG-1');
  fincaLimitada = await crearLocalidadDePrueba(limitado, 'REG-2');
  fincaAjena = await crearLocalidadDePrueba(cuenta.propietario, 'REG-3');
  ayudantes = new AyudantesDeSanidad(cuenta, fincaAjena);
  ayudantes.productoId = await ayudantes.crearProducto({ nombre: 'Ivermectina' });
});

describe('retiro de carne en ventas y bajas', () => {
  const enRetiro = async () => {
    const animalId = await animalEn(fincaLimitada);
    await ayudantes.aplicar(animalId, { fecha: '2026-10-01' });
    return animalId;
  };
  const consumo = (animalId: string, cambios: Record<string, unknown> = {}) => ({
    animalId,
    fecha: '2026-10-10',
    tipo: 'consumo_interno',
    ...cambios,
  });

  it('rechaza vender y dar de baja por consumo a un animal en retiro, sin tocar al animal', async () => {
    const animalId = await enRetiro();

    const venta = await vender(limitado, animalId, { fecha: '2026-10-10' });
    const baja = await limitado.post(BAJAS, consumo(animalId));

    expect(venta.cuerpo.error.codigo).toBe('animal_en_retiro');
    expect(baja.cuerpo.error.codigo).toBe('animal_en_retiro');
    const [fila] = await comoPropietario<{ arete: string }>('select arete from ganaderia.animales where id = $1', [
      animalId,
    ]);
    const arete = fila!.arete;
    expect(venta.cuerpo.error.mensaje).toContain(`arete ${arete}`);
    expect(baja.cuerpo.error.detalles).toMatchObject({ animalId, arete });
    expect((await comoPropietario('select 1 from ganaderia.bajas where animal_id = $1', [animalId])).length).toBe(0);
  });

  it('quien no tiene ganaderia.retiros.forzar no puede forzar, y con el permiso queda la auditoría «autorizar»', async () => {
    const animalId = await enRetiro();
    const motivo = { forzarRetiro: { motivo: 'El comprador pidió el animal ya' } };

    const sinPermiso = await vender(limitado, animalId, { fecha: '2026-10-10', ...motivo });
    const corto = await cuenta.propietario.post(BAJAS, consumo(animalId, { forzarRetiro: { motivo: 'urge' } }));
    const forzada = await cuenta.propietario.post(BAJAS, consumo(animalId, motivo));

    expect(sinPermiso.estado).toBe(403);
    expect(corto.estado).toBeGreaterThanOrEqual(400);
    expect(forzada.estado, JSON.stringify(forzada.cuerpo)).toBe(201);
    const rastro = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'ganaderia.retiros' and accion = 'autorizar' and registro_id = $1`,
      [forzada.cuerpo.baja.id],
    );
    expect(rastro).toEqual([{ motivo: 'El comprador pidió el animal ya' }]);
  });
});

describe('alcance por finca en compras, ventas, bajas y sus documentos', () => {
  it('quien tiene una sola finca ve solo lo suyo y no puede leer ni tocar lo de otra finca', async () => {
    const compraAjena = (await comprar(cuenta.propietario, fincaAjena)).cuerpo.compra.id as string;
    const ventaAjena = (await vender(cuenta.propietario, await animalEn(fincaAjena))).cuerpo.venta;
    const bajaAjena = (
      await cuenta.propietario.post(BAJAS, {
        animalId: await animalEn(fincaAjena),
        fecha: '2026-10-01',
        tipo: 'robo',
        detalleDeCausa: 'Se lo llevaron de noche del potrero',
      })
    ).cuerpo.baja.id as string;
    const documento = { clase: 'certificacion_de_denuncia', numero: 'D-9', fecha: '2026-03-02', emitidoPor: 'PNC' };
    expect((await cuenta.propietario.post(`${BAJAS}/${bajaAjena}/documentos`, documento)).estado).toBe(201);
    const compraPropia = (await comprar(limitado, fincaLimitada)).cuerpo.compra.id as string;

    const listaDeCompras = (await limitado.get(COMPRAS)).cuerpo as { id: string }[];
    const ajenas = [
      await limitado.get(`${COMPRAS}/${compraAjena}`),
      await completo.get(`${VENTAS}/${ventaAjena.id}`),
      await limitado.get(`${BAJAS}/${bajaAjena}`),
      await limitado.get(`${BAJAS}/${bajaAjena}/documentos`),
      await limitado.post(`${COMPRAS}/${compraAjena}/anulacion`, { motivo: 'No es mía' }),
    ];

    expect(ajenas.map((r) => r.estado)).toEqual([404, 404, 404, 404, 404]);
    expect(listaDeCompras.map((c) => c.id)).toEqual([compraPropia]);
    expect((await limitado.get(`${COMPRAS}/${compraPropia}`)).estado).toBe(200);
    expect((await limitado.get(VENTAS)).estado).toBe(403);
  });

  it('no vende ni compra en una finca que no tiene asignada', async () => {
    const animalAjeno = await animalEn(fincaAjena);

    const venta = await vender(limitado, animalAjeno);
    const compra = await comprar(limitado, fincaAjena);

    expect(venta.estado).toBe(404);
    expect(compra.estado).toBeGreaterThanOrEqual(400);
  });
});

describe('los precios en las bajas por venta', () => {
  it('se quitan a quien no tiene ganaderia.ventas.ver y los ve quien lo tiene', async () => {
    const animalId = await animalEn(fincaCompleta);
    const hecha = await vender(completo, animalId);
    const venta = hecha.cuerpo.venta;
    const [baja] = await comoPropietario<{ id: string }>('select id from ganaderia.bajas where venta_id = $1', [
      venta.id,
    ]);
    const propia = await animalEn(fincaLimitada);
    const ventaLimitada = (await vender(limitado, propia)).cuerpo.venta;
    const [bajaLimitada] = await comoPropietario<{ id: string }>('select id from ganaderia.bajas where venta_id = $1', [
      ventaLimitada.id,
    ]);

    const conPrecio = await completo.get(`${BAJAS}/${baja!.id}`);
    const sinPrecio = await limitado.get(`${BAJAS}/${bajaLimitada!.id}`);

    expect(conPrecio.cuerpo.venta).toMatchObject({ precioTotal: '5000.00', moneda: 'GTQ' });
    expect(sinPrecio.cuerpo.venta).toBeDefined();
    expect(sinPrecio.cuerpo.venta).not.toHaveProperty('precioTotal');
    expect(sinPrecio.cuerpo.venta).not.toHaveProperty('moneda');
  });
});
